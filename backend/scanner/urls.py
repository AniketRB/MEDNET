from django.urls import path
from . import views

urlpatterns = [
    path('recognize/', views.RecognizeView.as_view(), name='recognize'),
    path('verify-face/', views.VerifyFaceView.as_view(), name='verify-face'),
]
