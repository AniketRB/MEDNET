from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from django.utils import timezone
import numpy as np

from patients.models import Patient, FaceEmbedding, ScanLog, SystemSettings
from patients.serializers import PatientSerializer
from .face_service import detect_and_embed, compute_similarity, decode_confidence, image_from_base64


class RecognizeView(APIView):
    """
    POST: Takes a base64 image frame, detects face,
    searches vector DB, returns match result.
    """
    def post(self, request):
        image_b64 = request.data.get('image')
        camera_id = request.data.get('camera_id', 'camera_0')

        # Truncate camera_id to fit ScanLog.camera_id varchar(50)
        camera_id = str(camera_id)[:50]

        if not image_b64:
            return Response({'error': 'No image provided.'}, status=status.HTTP_400_BAD_REQUEST)

        # Decode image
        img = image_from_base64(image_b64)
        if img is None:
            return Response({'status': 'no_face', 'message': 'Could not decode image.'})

        # Detect faces
        faces = detect_and_embed(img)
        if not faces:
            return Response({'status': 'no_face', 'message': 'No face detected.'})

        # Use highest quality face
        best_face = max(faces, key=lambda x: x['quality_score'])

        # Quality gate — face too small or low confidence
        if best_face['quality_score'] < 0.3:
            return Response({'status': 'poor_quality', 'message': 'Face too small or unclear. Move closer.'})

        query_embedding = best_face['embedding']

        # Get thresholds from settings
        high_threshold = float(SystemSettings.get('high_threshold', '0.82'))
        medium_threshold = float(SystemSettings.get('medium_threshold', '0.65'))

        # Search all embeddings
        all_embeddings = FaceEmbedding.objects.select_related('patient').all()

        best_score = 0.0
        best_patient = None

        for emb_obj in all_embeddings:
            score = compute_similarity(query_embedding, list(emb_obj.embedding))
            if score > best_score:
                best_score = score
                best_patient = emb_obj.patient

        # Determine match result
        if best_score >= high_threshold:
            match_status = 'matched'
            confidence_tier = 'high'
        elif best_score >= medium_threshold:
            match_status = 'matched'
            confidence_tier = 'medium'
        else:
            match_status = 'unknown'
            confidence_tier = 'low'
            best_patient = None

        # Log the scan
        ScanLog.objects.create(
            patient=best_patient,
            camera_id=camera_id,
            confidence_score=round(best_score, 4),
            match_status=match_status if best_score >= medium_threshold else 'unknown',
        )

        # Update last visit if matched
        if best_patient and match_status == 'matched':
            best_patient.last_visit = timezone.now()
            best_patient.save(update_fields=['last_visit'])

        if match_status == 'matched' and best_patient:
            serializer = PatientSerializer(best_patient, context={'request': request})
            return Response({
                'status': 'matched',
                'confidence_tier': confidence_tier,
                'confidence_score': round(best_score, 4),
                'patient': serializer.data,
                'bbox': best_face['bbox'],
            })
        else:
            return Response({
                'status': 'unknown',
                'confidence_tier': 'low',
                'confidence_score': round(best_score, 4),
                'message': 'Patient not recognized. Would you like to register?',
                'bbox': best_face['bbox'],
            })


class VerifyFaceView(APIView):
    """
    POST: Check if a submitted image has a valid detectable face.
    Used during registration to validate each captured frame.
    """
    def post(self, request):
        image_b64 = request.data.get('image')
        if not image_b64:
            return Response({'valid': False, 'message': 'No image provided.'})

        img = image_from_base64(image_b64)
        if img is None:
            return Response({'valid': False, 'message': 'Could not decode image.'})

        faces = detect_and_embed(img)
        if not faces:
            return Response({'valid': False, 'message': 'No face detected in this image.'})

        if len(faces) > 1:
            return Response({'valid': False, 'message': 'Multiple faces detected. Only one person per frame.'})

        best = faces[0]
        if best['quality_score'] < 0.3:
            return Response({'valid': False, 'message': 'Face quality too low. Ensure good lighting and move closer.'})

        return Response({
            'valid': True,
            'quality_score': round(best['quality_score'], 3),
            'bbox': best['bbox'],
            'message': 'Face detected successfully.',
        })