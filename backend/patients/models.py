from django.db import models
from pgvector.django import VectorField
import uuid


def generate_patient_id():
    return 'P-' + str(uuid.uuid4()).upper()[:6]


def generate_face_id():
    return 'F-' + str(uuid.uuid4()).upper()[:6]


class Patient(models.Model):
    GENDER_CHOICES = [('M', 'Male'), ('F', 'Female'), ('O', 'Other')]
    BLOOD_GROUP_CHOICES = [
        ('A+', 'A+'), ('A-', 'A-'), ('B+', 'B+'), ('B-', 'B-'),
        ('AB+', 'AB+'), ('AB-', 'AB-'), ('O+', 'O+'), ('O-', 'O-'),
    ]
    CATEGORY_CHOICES = [
        ('cash', 'Cash'), ('insurance', 'Insurance'), ('corporate', 'Corporate')
    ]

    patient_id = models.CharField(max_length=20, unique=True, default=generate_patient_id)
    full_name = models.CharField(max_length=255)
    date_of_birth = models.DateField()
    gender = models.CharField(max_length=1, choices=GENDER_CHOICES)
    contact_number = models.CharField(max_length=15)
    blood_group = models.CharField(max_length=3, choices=BLOOD_GROUP_CHOICES)
    primary_doctor = models.CharField(max_length=255, blank=True)
    department = models.CharField(max_length=255, blank=True)
    category = models.CharField(max_length=20, choices=CATEGORY_CHOICES, default='cash')
    insurance_id = models.CharField(max_length=100, blank=True)
    abha_id = models.CharField(max_length=100, blank=True)
    emergency_contact = models.CharField(max_length=15, blank=True)
    emergency_contact_name = models.CharField(max_length=255, blank=True)
    profile_picture = models.ImageField(upload_to='profiles/', blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    last_visit = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.patient_id} - {self.full_name}"


class FaceEmbedding(models.Model):
    ANGLE_CHOICES = [
        ('front', 'Front'),
        ('left', 'Slight Left'),
        ('right', 'Slight Right'),
        ('up', 'Slight Up'),
        ('uploaded', 'Uploaded Photo'),
    ]

    face_id = models.CharField(max_length=20, unique=True, default=generate_face_id)
    patient = models.ForeignKey(Patient, on_delete=models.CASCADE, related_name='embeddings')
    embedding = VectorField(dimensions=512)
    angle_label = models.CharField(max_length=20, choices=ANGLE_CHOICES, default='front')
    quality_score = models.FloatField(default=0.0)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.face_id} -> {self.patient.patient_id}"


class ScanLog(models.Model):
    STATUS_CHOICES = [
        ('matched', 'Matched'),
        ('unknown', 'Unknown'),
        ('low_confidence', 'Low Confidence'),
    ]

    patient = models.ForeignKey(Patient, on_delete=models.SET_NULL, null=True, blank=True)
    camera_id = models.CharField(max_length=50, default='camera_0')
    confidence_score = models.FloatField(default=0.0)
    match_status = models.CharField(max_length=20, choices=STATUS_CHOICES)
    timestamp = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-timestamp']

    def __str__(self):
        return f"{self.match_status} - {self.timestamp}"


class SystemSettings(models.Model):
    key = models.CharField(max_length=100, unique=True)
    value = models.CharField(max_length=500)

    @classmethod
    def get(cls, key, default=None):
        try:
            return cls.objects.get(key=key).value
        except cls.DoesNotExist:
            return default

    @classmethod
    def set(cls, key, value):
        obj, _ = cls.objects.get_or_create(key=key)
        obj.value = str(value)
        obj.save()
        return obj