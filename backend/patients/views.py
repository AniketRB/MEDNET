from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from django.shortcuts import get_object_or_404
from django.core.files.base import ContentFile
from django.utils import timezone
import base64
import uuid

from .models import Patient, FaceEmbedding, ScanLog, SystemSettings
from .serializers import (
    PatientSerializer, PatientListSerializer,
    ScanLogSerializer, SystemSettingsSerializer
)
from scanner.face_service import detect_and_embed, average_embeddings, image_from_base64


class PatientListView(APIView):
    def get(self, request):
        patients = Patient.objects.all()
        
        # Filters
        search = request.query_params.get('search', '')
        category = request.query_params.get('category', '')
        department = request.query_params.get('department', '')
        blood_group = request.query_params.get('blood_group', '')

        if search:
            patients = patients.filter(full_name__icontains=search) | \
                      patients.filter(patient_id__icontains=search)
        if category:
            patients = patients.filter(category=category)
        if department:
            patients = patients.filter(department__icontains=department)
        if blood_group:
            patients = patients.filter(blood_group=blood_group)

        serializer = PatientListSerializer(patients, many=True, context={'request': request})
        return Response({'patients': serializer.data, 'total': patients.count()})


class PatientDetailView(APIView):
    def get(self, request, patient_id):
        patient = get_object_or_404(Patient, patient_id=patient_id)
        serializer = PatientSerializer(patient, context={'request': request})
        return Response(serializer.data)

    def put(self, request, patient_id):
        patient = get_object_or_404(Patient, patient_id=patient_id)
        serializer = PatientSerializer(patient, data=request.data, partial=True, context={'request': request})
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    def delete(self, request, patient_id):
        patient = get_object_or_404(Patient, patient_id=patient_id)
        # Embeddings are cascade deleted via FK
        patient.delete()
        return Response({'message': f'Patient {patient_id} deleted successfully.'})


class PatientRegisterView(APIView):
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def post(self, request):
        data = request.data

        # Create patient
        patient = Patient(
            full_name=data.get('full_name'),
            date_of_birth=data.get('date_of_birth'),
            gender=data.get('gender'),
            contact_number=data.get('contact_number'),
            blood_group=data.get('blood_group'),
            primary_doctor=data.get('primary_doctor', ''),
            department=data.get('department', ''),
            category=data.get('category', 'cash'),
            insurance_id=data.get('insurance_id', ''),
            abha_id=data.get('abha_id', ''),
            emergency_contact=data.get('emergency_contact', ''),
            emergency_contact_name=data.get('emergency_contact_name', ''),
        )

        # Profile picture from base64
        profile_b64 = data.get('profile_picture_base64')
        if profile_b64:
            try:
                if ',' in profile_b64:
                    profile_b64 = profile_b64.split(',')[1]
                img_data = base64.b64decode(profile_b64)
                filename = f"profile_{uuid.uuid4().hex}.jpg"
                patient.profile_picture.save(filename, ContentFile(img_data), save=False)
            except Exception as e:
                pass

        patient.save()

        # Process face embeddings
        frames_data = data.get('frames', [])
        if isinstance(frames_data, str):
            import json
            frames_data = json.loads(frames_data)

        embedding_results = []
        for frame in frames_data:
            try:
                img = image_from_base64(frame['image'])
                if img is None:
                    continue
                faces = detect_and_embed(img)
                if faces:
                    best_face = max(faces, key=lambda x: x['quality_score'])
                    embedding_results.append({
                        'embedding': best_face['embedding'].tolist(),
                        'quality_score': best_face['quality_score'],
                        'angle_label': frame.get('angle', 'front'),
                    })
            except Exception as e:
                continue

        if not embedding_results:
            patient.delete()
            return Response(
                {'error': 'No valid face detected in any of the provided frames.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Save embeddings
        for result in embedding_results:
            FaceEmbedding.objects.create(
                patient=patient,
                embedding=result['embedding'],
                angle_label=result['angle_label'],
                quality_score=result['quality_score'],
            )

        serializer = PatientSerializer(patient, context={'request': request})
        return Response({
            'message': 'Patient registered successfully.',
            'patient': serializer.data,
            'embeddings_stored': len(embedding_results),
        }, status=status.HTTP_201_CREATED)


class ScanLogListView(APIView):
    def get(self, request):
        logs = ScanLog.objects.select_related('patient').all()[:200]
        serializer = ScanLogSerializer(logs, many=True)
        return Response({'logs': serializer.data, 'total': ScanLog.objects.count()})


class SystemSettingsView(APIView):
    def get(self, request):
        settings_obj = SystemSettings.objects.all()
        serializer = SystemSettingsSerializer(settings_obj, many=True)
        
        # Return as key-value dict
        result = {s['key']: s['value'] for s in serializer.data}
        
        # Defaults
        defaults = {
            'high_threshold': '0.82',
            'medium_threshold': '0.65',
            'default_camera': '0',
        }
        for k, v in defaults.items():
            if k not in result:
                result[k] = v
        
        return Response(result)

    def post(self, request):
        for key, value in request.data.items():
            SystemSettings.set(key, value)
        return Response({'message': 'Settings updated.'})


class EnrollmentQualityView(APIView):
    def get(self, request):
        patients = Patient.objects.prefetch_related('embeddings').all()
        result = []
        for patient in patients:
            embeddings = patient.embeddings.all()
            count = embeddings.count()
            avg_quality = sum(e.quality_score for e in embeddings) / count if count > 0 else 0
            needs_reenroll = count < 3 or avg_quality < 0.5
            result.append({
                'patient_id': patient.patient_id,
                'full_name': patient.full_name,
                'embedding_count': count,
                'avg_quality_score': round(avg_quality, 3),
                'needs_reenroll': needs_reenroll,
                'status': 'poor' if needs_reenroll else 'good',
            })
        return Response({'patients': result})