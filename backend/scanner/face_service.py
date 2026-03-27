import cv2
import numpy as np
import insightface
from insightface.app import FaceAnalysis
from django.conf import settings
import os
import logging

logger = logging.getLogger(__name__)

_face_app = None


def get_face_app():
    """Singleton - load model once, reuse forever."""
    global _face_app
    if _face_app is None:
        logger.info("Loading InsightFace model (buffalo_l)...")
        os.makedirs(settings.INSIGHTFACE_ROOT, exist_ok=True)
        _face_app = FaceAnalysis(
            name='buffalo_l',
            root=settings.INSIGHTFACE_ROOT,
            providers=['CUDAExecutionProvider', 'CPUExecutionProvider']
        )
        _face_app.prepare(ctx_id=0, det_size=(640, 640))
        logger.info("InsightFace model loaded on GPU.")
    return _face_app


def detect_and_embed(image_array):
    """
    Takes a numpy image array (BGR from OpenCV).
    Returns list of dicts with bbox, embedding, quality_score.
    Returns empty list if no face detected.
    """
    app = get_face_app()
    faces = app.get(image_array)

    if not faces:
        return []

    results = []
    img_h, img_w = image_array.shape[:2]

    for face in faces:
        bbox = face.bbox.astype(int).tolist()
        embedding = face.embedding  # 512-dim ArcFace vector
        
        # Quality score based on face size relative to image
        face_w = bbox[2] - bbox[0]
        face_h = bbox[3] - bbox[1]
        face_area_ratio = (face_w * face_h) / (img_w * img_h)
        
        # Detection confidence from RetinaFace
        det_score = float(face.det_score)
        
        # Combined quality score
        quality_score = min(1.0, (det_score * 0.7) + (min(face_area_ratio * 10, 1.0) * 0.3))

        results.append({
            'bbox': bbox,
            'embedding': embedding,
            'quality_score': quality_score,
            'det_score': det_score,
            'landmark': face.kps.tolist() if face.kps is not None else [],
        })

    return results


def compute_similarity(embedding1, embedding2):
    """Cosine similarity between two 512-d vectors."""
    e1 = np.array(embedding1)
    e2 = np.array(embedding2)
    
    norm1 = np.linalg.norm(e1)
    norm2 = np.linalg.norm(e2)
    
    if norm1 == 0 or norm2 == 0:
        return 0.0
    
    return float(np.dot(e1, e2) / (norm1 * norm2))


def average_embeddings(embeddings_list):
    """Average multiple embeddings into one for better accuracy."""
    if not embeddings_list:
        return None
    arr = np.array(embeddings_list)
    avg = np.mean(arr, axis=0)
    # Normalize
    norm = np.linalg.norm(avg)
    if norm > 0:
        avg = avg / norm
    return avg.tolist()


def decode_confidence(score):
    """Returns confidence tier based on cosine similarity score."""
    if score >= 0.82:
        return 'high'
    elif score >= 0.65:
        return 'medium'
    else:
        return 'low'


def image_from_base64(base64_string):
    """Decode base64 image string to numpy array."""
    import base64
    if ',' in base64_string:
        base64_string = base64_string.split(',')[1]
    img_bytes = base64.b64decode(base64_string)
    img_array = np.frombuffer(img_bytes, dtype=np.uint8)
    img = cv2.imdecode(img_array, cv2.IMREAD_COLOR)
    return img


def image_to_base64(image_array):
    """Encode numpy image array to base64 string."""
    import base64
    _, buffer = cv2.imencode('.jpg', image_array)
    return base64.b64encode(buffer).decode('utf-8')