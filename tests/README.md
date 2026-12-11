# اختبارات لَمّة

تحتاج Python مع Playwright (`pip install playwright && playwright install chromium`).

للتشغيل على نسخة محلية:

```bash
python3 -m http.server 8765            # من مجلد المشروع
cd server && npx wrangler dev --port 8787 --ip 127.0.0.1   # خادم الغرف المحلي
```

| الملف | وش يفحص |
|---|---|
| `scenarios.py` | الخطوات الغلط: لمسات مزدوجة، زر الرجوع، بيانات تالفة، روابط غلط، الخادم واقف، ضغط «ابدأ» مرتين |
| `monkey.py` | ٢٠ مستخدم معًا بخطوات عشوائية سريعة، وفحص الثوابت بعد كل خطوة |
| `online_load.py` | ٢٠ جهاز في ٥ غرف، مع انقطاع ورجوع وخروج المضيف |
| `offline_games.py` | الألعاب الـ١٢ على جوال واحد من البداية للنهاية |

أمثلة:

```bash
python3 tests/scenarios.py http://localhost:8765/
python3 tests/monkey.py http://localhost:8765/ 20 120
python3 tests/online_load.py http://localhost:8765/
# على الموقع المباشر:
python3 tests/scenarios.py https://belalpark.github.io/family-game/
```
