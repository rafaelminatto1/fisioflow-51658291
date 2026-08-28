#!/usr/bin/env python3
"""Create a test exercise with multiple media for PhotoSwipe 5 validation."""

import json
import requests
import sys

# Auth token from browser localStorage
AUTH_TOKEN = "eyJhbGciOiJFZERTQSIsImtpZCI6IjM1NDViNjdiLWJiMzItNDMzYi1hNDNkLTBhY2E5ODZkMDQ4YyJ9.eyJpYXQiOjE3ODc4NDEwNDAsIm5hbWUiOiJSYWZhZWwgTWluYXR0byBkZSBNYXJ0aW5vIiwiZW1haWwiOiJyYWZhZWwubWluYXR0b0B5YWhvby5jb20uYnIiLCJlbWFpbFZlcmlmaWVkIjp0cnVlLCJjcmVhdGVkQXQiOiIyMDI2LTA0LTE0VDIwOjQ3OjE0LjMzMVoiLCJ1cGRhdGVkQXQiOiIyMDI2LTA1LTE2VDA0OjA4OjI3Ljc1MFoiLCJyb2xlIjoiYXV0aGVudGljYXRlZCIsImJhbm5lZCI6ZmFsc2UsImJhblJlYXNvbiI6bnVsbCwiYmFuRXhwaXJlcyI6bnVsbCwiaWQiOiI0YTM4Mzc2OS1kODViLTQ2MTMtYmFjZS1iMWQ0NTMwYmFjMDMiLCJzdWIiOiI0YTM4Mzc2OS1kODViLTQ2MTMtYmFjZS1iMWQ0NTMwYmFjMDMiLCJleHAiOjE3ODc4NDE5NDAsImlzcyI6Imh0dHBzOi8vZXAtd2FuZGVyaW5nLWJvbnVzLWFjajR6d3ZvLm5lb25hdXRoLnNhLWVhc3QtMS5hd3MubmVvbi50ZWNoIiwiYXVkIjoiaHR0cHM6Ly9lcC13YW5kZXJpbmctYm9udXMtYWNqNHp3dm8ubmVvbmF1dGguc2EtZWFzdC0xLmF3cy5uZW9uLnRlY2gifQ.MooBjjFTxg2eI4P1P0jOMDewBIGfdLrFYxaoymUepBKUv2vaNMl-qcIW8rxvrk76cEBh2Dryu3tJp4kcsYgzBg"

API_BASE = "https://api-pro.moocafisio.com.br/api"
HEADERS = {
    "Authorization": f"Bearer {AUTH_TOKEN}",
    "Content-Type": "application/json"
}

# Exercise data with 5 media items
exercise_data = {
    "name": "TEST - Multi Media Exercise",
    "nameEn": "TEST - Multi Media Exercise",
    "slug": "test-multi-media-exercise",
    "categoryId": "fortalecimento",
    "difficulty": "iniciante",
    "description": "Test exercise with multiple media for PhotoSwipe 5 validation",
    "instructions": "Test exercise with multiple media items for gallery validation",
    "sets": 3,
    "repetitions": 12,
    "durationSeconds": 30,
    "bodyParts": ["Core", "Membro Inferior"],
    "equipment": ["Sem Equipamento"],
    "media": [
        {
            "type": "image",
            "url": "https://www.moocafisio.com.br/exercises/illustrations/quatro-apoios-estabilizacao.avif",
            "caption": "Posição de 4 apoios (Four Point Kneeling)",
            "orderIndex": 0
        },
        {
            "type": "image",
            "url": "https://www.moocafisio.com.br/exercises/illustrations/ab-wheel-rollout.avif",
            "caption": "Ab Wheel Rollout",
            "orderIndex": 1
        },
        {
            "type": "image",
            "url": "https://www.moocafisio.com.br/exercises/illustrations/afundo.avif",
            "caption": "Afundo (Lunge)",
            "orderIndex": 2
        },
        {
            "type": "video",
            "url": "https://www.moocafisio.com.br/exercises/videos/demo-squat.mp4",
            "caption": "Vídeo demonstrativo do agachamento",
            "thumbnailUrl": "https://www.moocafisio.com.br/exercises/illustrations/afundo.avif",
            "orderIndex": 3
        },
        {
            "type": "youtube",
            "url": "https://www.youtube.com/watch?v=7uZ-nBPwXgA",
            "caption": "Tutorial de agachamento correto",
            "thumbnailUrl": "https://img.youtube.com/vi/7uZ-nBPwXgA/maxresdefault.jpg",
            "orderIndex": 4
        }
    ]
}

def create_exercise():
    url = f"{API_BASE}/exercises"
    print(f"Creating test exercise...")
    print(f"API: {url}")
    
    try:
        response = requests.post(
            url,
            headers=HEADERS,
            json=exercise_data,
            timeout=30
        )
        
        print(f"Status: {response.status_code}")
        print(f"Response: {response.text}")
        
        if response.status_code in (200, 201):
            data = response.json()
            exercise_id = data.get('data', {}).get('id')
            print(f"\n✅ Exercise created successfully!")
            print(f"Exercise ID: {exercise_id}")
            print(f"View at: https://www.moocafisio.com.br/exercises/{exercise_id}")
            return exercise_id
        else:
            print(f"\n❌ Failed to create exercise")
            return None
            
    except Exception as e:
        print(f"Error: {e}")
        return None

if __name__ == "__main__":
    create_exercise()