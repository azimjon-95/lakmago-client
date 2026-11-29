# Kategoriya rasmlarini qŏşiş

Hozir kategoriyalar çizma (SVG) bilan kŏrsatiladi. Uzum'dagi kabi
**haqiqiy taom fotolari** qŏyiş uçun quyidagi qadamlarni bajaring.

---

## 1. Rasmlarni tayyorlaş

Har kategoriya uçun bitta foto kerak. Talablar:

- **Oq fon** (Uzum'dagi kabi) — PNG şaffof fon ham bŏladi
- Kamida **200×200 px** (400×400 yaxşiroq)
- Taom markazda, çetlarida biroz bŏşliq

Fayl nomlari **aynan** şunday bŏlsin:

```
milliy.png        choyxona.png     fastfood.png
lavash.png        burger.png       pitsa.png
sushi.png         shashlik.png     tovuq.png
shirinlik.png     salqin.png       magazin_oziq.png
```

**Rasm qayerdan oliş:**
- Restoranlariñizdan haqiqiy taom fotolari (eng yaxşisi — ŏz brendiñiz)
- Yoki bepul stok: unsplash.com, pexels.com (tijorat uçun ruxsat berilgan)

---

## 2. Cloudinary'ga yuklaş

Serverda (rasmlar papkasi bilan birga):

```bash
cd ~/projects/lakmago-server
node scripts/upload-categories.js ./rasmlar
```

Skript har rasmni yuklab, oxirida tayyor kod çiqaradi:

```
milliy: 'https://res.cloudinary.com/dnq8oy7l8/image/upload/v1/lokmago/categories/milliy.png',
choyxona: 'https://res.cloudinary.com/.../choyxona.png',
...
```

---

## 3. Havolalarni qŏyiş

`src/data/categories.js` faylini oçiñ va `img` maydonlarini tŏldiriñ:

```js
export const CATEGORIES = [
  {
    id: 'milliy',
    label: 'Milliy taom',
    art: 'milliy',
    img: 'https://res.cloudinary.com/dnq8oy7l8/image/upload/v1/lokmago/categories/milliy.png',
  },
  ...
];
```

Keyin Vercel'ga deploy qiliñ (`git push`).

---

## Muhim jihatlar

**Zaxira (fallback)** — agar `img` bŏş bŏlsa yoki rasm yuklanmasa,
avtomatik çizma kŏrsatiladi. Ilova heç qaçon bŏş kvadrat kŏrsatmaydi.

**Optimizatsiya** — rasmlar Cloudinary orqali avtomatik WebP/AVIF formatiga
ŏgiriladi va kerakli ŏlçamda beriladi (`f_auto,q_auto,c_fit`). Trafik tejaladi.

**Bir joyda boşqariladi** — `categories.js` faylini ŏzgartirsañiz,
boş sahifa ham, qidiruv filtri ham avtomatik yangilanadi.
