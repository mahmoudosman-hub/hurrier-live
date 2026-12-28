# Hurrier Live

لوحة الهورير فيو للكباتن.

- الداشبورد: https://mahmoudosman-hub.github.io/hurrier-live/
- الفيدر (Tampermonkey): https://mahmoudosman-hub.github.io/hurrier-live/hurrier-tampermonkey.user.js

## المصدر

`index.html` هو المصدر الوحيد. هو اللي GitHub Pages بيخدمه، وأي تعديل بيتم فيه مباشرة.

مفيش build ولا npm ولا vite في الريبو، ومفيش أي ملف بيتولد من التعديل في مكان تاني.

- رقم نسخة الداشبورد في `APP_VERSION` جوه `index.html`.
- رقم نسخة الفيدر في سطر `@version` جوه `hurrier-tampermonkey.user.js`.

`src/app.jsx` كان نسخة قديمة متوقفة عند 10.60 ومش بيتبني منه أي حاجة، فاتشال عشان محدش يتلخبط.

الكود القديم اللي كان في `src/` (app.jsx وسكربت البناء) مش ضايع: موجود في الهيستوري عند commit c37d774، وينفع نرجعه من هناك لو احتجناه.

## الرجوع لنسخة قديمة

السجل هو git، والرجوع لأي نسخة = الرجوع للـcommit بتاعها.

| النسخة | الملف | commit |
|---|---|---|
| داشبورد 10.62 | index.html | 4b9540a |
| داشبورد 10.61 | index.html | 6714281 |
| داشبورد 10.60 | index.html | 55237a0 |
| فيدر 10.60 | hurrier-tampermonkey.user.js | 216c097 |
| فيدر 10.59 | hurrier-tampermonkey.user.js | 62ff63e |
