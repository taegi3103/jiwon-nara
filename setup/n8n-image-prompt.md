# 지원나라 n8n 이미지 생성 프롬프트

기존 OpenAI - Generate Image HTTP Request 노드의 JSON Body에서 prompt만 교체합니다. 기존 모델, 크기, 품질, 출력 형식, R2 저장 경로는 유지합니다.

```javascript
"prompt": "Create a realistic editorial photograph for a Korean public policy information blog. Exact policy topic: " + $('Supabase - Get Titles').first().json.titles[0] + ". Identify the specific benefit, intended recipient and real-world activity implied by this topic. Depict that activity in its natural Korean setting. Medical aid: hospital examination or pharmacy; senior care: home visit or daily living assistance; housing: apartment or moving; youth employment: workplace or training; small business: shop or workshop; education: classroom or study. These are examples only; choose a scene specific to the actual topic. Do not default to a desk consultation, paperwork, or elderly people unless essential to the topic. Vary setting, age, composition, camera angle and subjects according to the policy. Natural editorial photography, no readable text, logos, watermarks or fabricated official documents."
```

검증: 의료급여, 청년 취업, 주거, 소상공인 등 서로 다른 주제의 이미지가 실제 활동과 장소에서 구분되는지 확인합니다. 기존 워크플로우에는 이 변경이 아직 적용되지 않았습니다.
