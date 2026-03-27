from rest_framework import serializers
from .models import Patient, FaceEmbedding, ScanLog, SystemSettings
from datetime import date


def _parse_date(value):
    """Return a date object whether value is already a date or an ISO string."""
    if isinstance(value, date):
        return value
    if isinstance(value, str):
        # Handles 'YYYY-MM-DD' (and datetime strings by truncating)
        return date.fromisoformat(value[:10])
    return None


def _calc_age(born):
    parsed = _parse_date(born)
    if parsed is None:
        return None
    today = date.today()
    return today.year - parsed.year - ((today.month, today.day) < (parsed.month, parsed.day))


class FaceEmbeddingSerializer(serializers.ModelSerializer):
    class Meta:
        model = FaceEmbedding
        fields = ['face_id', 'angle_label', 'quality_score', 'created_at']


class PatientSerializer(serializers.ModelSerializer):
    embeddings = FaceEmbeddingSerializer(many=True, read_only=True)
    embedding_count = serializers.SerializerMethodField()
    age = serializers.SerializerMethodField()
    profile_picture_url = serializers.SerializerMethodField()

    class Meta:
        model = Patient
        fields = [
            'id', 'patient_id', 'full_name', 'date_of_birth', 'age',
            'gender', 'contact_number', 'blood_group', 'primary_doctor',
            'department', 'category', 'insurance_id', 'abha_id',
            'emergency_contact', 'emergency_contact_name',
            'profile_picture', 'profile_picture_url',
            'created_at', 'updated_at', 'last_visit',
            'embeddings', 'embedding_count'
        ]
        read_only_fields = ['patient_id', 'created_at', 'updated_at']

    def get_embedding_count(self, obj):
        return obj.embeddings.count()

    def get_age(self, obj):
        return _calc_age(obj.date_of_birth)

    def get_profile_picture_url(self, obj):
        request = self.context.get('request')
        if obj.profile_picture and request:
            return request.build_absolute_uri(obj.profile_picture.url)
        return None


class PatientListSerializer(serializers.ModelSerializer):
    """Lightweight serializer for list view."""
    embedding_count = serializers.SerializerMethodField()
    age = serializers.SerializerMethodField()
    profile_picture_url = serializers.SerializerMethodField()

    class Meta:
        model = Patient
        fields = [
            'id', 'patient_id', 'full_name', 'date_of_birth', 'age',
            'gender', 'blood_group', 'primary_doctor', 'department',
            'category', 'profile_picture_url', 'last_visit',
            'created_at', 'embedding_count'
        ]

    def get_embedding_count(self, obj):
        return obj.embeddings.count()

    def get_age(self, obj):
        return _calc_age(obj.date_of_birth)

    def get_profile_picture_url(self, obj):
        request = self.context.get('request')
        if obj.profile_picture and request:
            return request.build_absolute_uri(obj.profile_picture.url)
        return None


class ScanLogSerializer(serializers.ModelSerializer):
    patient_name = serializers.SerializerMethodField()
    patient_id = serializers.SerializerMethodField()

    class Meta:
        model = ScanLog
        fields = ['id', 'patient_name', 'patient_id', 'camera_id',
                  'confidence_score', 'match_status', 'timestamp']

    def get_patient_name(self, obj):
        return obj.patient.full_name if obj.patient else 'Unknown'

    def get_patient_id(self, obj):
        return obj.patient.patient_id if obj.patient else None


class SystemSettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = SystemSettings
        fields = ['key', 'value']