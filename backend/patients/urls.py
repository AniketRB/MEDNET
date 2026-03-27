from django.urls import path
from . import views

urlpatterns = [
    path('', views.PatientListView.as_view(), name='patient-list'),
    path('register/', views.PatientRegisterView.as_view(), name='patient-register'),
    path('<str:patient_id>/', views.PatientDetailView.as_view(), name='patient-detail'),
    path('logs/scan/', views.ScanLogListView.as_view(), name='scan-logs'),
    path('settings/system/', views.SystemSettingsView.as_view(), name='system-settings'),
    path('quality/enrollment/', views.EnrollmentQualityView.as_view(), name='enrollment-quality'),
]