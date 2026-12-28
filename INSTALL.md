# คู่มือติดตั้ง (ทำผ่านเบราว์เซอร์ทั้งหมด)

## สิ่งที่ต้องมี

- บัญชี Google 1 บัญชี (แนะนำบัญชีของหน่วยงาน ข้อมูลทั้งหมดจะอยู่ในบัญชีนี้)
- บัญชี GitHub 1 บัญชี (สมัครฟรีที่ https://github.com)
- เบราว์เซอร์ Chrome หรือ Edge บนคอมพิวเตอร์
- ไฟล์ `saraban.zip` ที่แตกไฟล์แล้ว (คลิกขวา > Extract All)

> ไม่ต้องติดตั้ง Node.js, clasp, Google Cloud Console หรือ Client ID

---

## ส่วนที่ 1: ฝั่งเซิร์ฟเวอร์ (Apps Script)

### ขั้นที่ 1 สร้างโปรเจกต์

1. เปิด https://script.google.com แล้วกด **โปรเจกต์ใหม่ (New project)**
2. คลิกชื่อ "Untitled project" ด้านบน เปลี่ยนเป็น `ระบบงานสารบรรณ`

### ขั้นที่ 2 แสดงไฟล์ appsscript.json

1. กดรูปเฟือง **Project Settings** ด้านซ้าย
2. ติ๊ก **Show "appsscript.json" manifest file in editor**
3. กลับไปที่ **Editor** (รูป `< >`)

### ขั้นที่ 3 วางโค้ด

เปิดไฟล์ในโฟลเดอร์ `api/src` ด้วย Notepad แล้วคัดลอกไปวาง

1. `appsscript.json` : ลบของเดิมทั้งหมด วางของใหม่
2. `Code.gs` : ลบของเดิมทั้งหมด วางของใหม่
3. ไฟล์ที่เหลือ กด **+** ข้างคำว่า Files > **Script** แล้วตั้งชื่อ (ไม่ต้องพิมพ์ `.gs`) ทีละไฟล์:
   `Schema`, `Setup`, `Auth`, `Repository`, `Documents`, `Files`, `Ocr`, `Backup`
4. กดปุ่มบันทึก (รูปแผ่นดิสก์) หรือ Ctrl+S

**ผลที่ควรเห็น:** มีไฟล์ 10 ไฟล์ ไม่มีข้อความแจ้งข้อผิดพลาด

### ขั้นที่ 4 รัน setup

1. คลิกเปิดไฟล์ `Setup.gs`
2. ด้านบน เลือกฟังก์ชัน **setup** แล้วกด **Run**
3. หน้าต่างขออนุญาต: **Review permissions** > เลือกบัญชี >
   ถ้าเห็น "Google hasn't verified this app" ให้กด **Advanced** > **Go to ระบบงานสารบรรณ (unsafe)** > **Allow**
   (ข้อความนี้ขึ้นเพราะเป็นสคริปต์ที่คุณสร้างเอง ไม่ได้ส่งให้ Google ตรวจ)
4. รอจน Execution log ขึ้นว่า "ติดตั้งเสร็จแล้ว" (ประมาณ 1 นาที)

**ผลที่ควรเห็น** ใน Execution log:

```
=== จดรหัสนี้ไว้ (แสดงครั้งเดียว) ===
ชื่อผู้ใช้: admin
รหัสผ่านชั่วคราว: ************
ติดตั้งเสร็จแล้ว
```

**จดรหัสผ่านไว้ทันที** ใน Google Drive จะมีไฟล์ `ฐานข้อมูลสารบรรณ` และโฟลเดอร์ `ไฟล์งานสารบรรณ`

> รัน `setup` ซ้ำได้ ไม่ลบข้อมูลและไม่เปลี่ยนรหัสผ่าน

5. เลือกฟังก์ชัน **healthCheck** แล้วกด **Run** ต้องขึ้น "สรุป: ผ่านทั้งหมด"

### ขั้นที่ 5 ใส่ชื่อหน่วยงาน

เปิดสเปรดชีต `ฐานข้อมูลสารบรรณ` > ชีต **Settings** แล้วแก้คอลัมน์ `value`

| key | ใส่อะไร |
|---|---|
| agencyName | ชื่อหน่วยงาน |
| developerName | ชื่อผู้พัฒนา |
| contact | ช่องทางติดต่อ (เบอร์โทร อีเมล) |
| visitCount | ไม่ต้องแก้ |

> **ห้ามแชร์สเปรดชีตและโฟลเดอร์ไฟล์ให้คนอื่นหรือแบบ "ทุกคนที่มีลิงก์"**

### ขั้นที่ 6 Deploy

1. กลับไป Apps Script กด **Deploy** > **New deployment**
2. กดรูปเฟืองข้าง "Select type" > **Web app**
3. ตั้งค่า
   - Execute as: **Me**
   - Who has access: **Anyone**
4. กด **Deploy** แล้วคัดลอก **Web app URL** (ลงท้ายด้วย `/exec`)

**ผลที่ควรเห็น:** เปิด URL นั้นในเบราว์เซอร์ จะเห็น `API ระบบงานสารบรรณทำงานอยู่`

---

## ส่วนที่ 2: ฝั่งเว็บ (GitHub Pages)

### ขั้นที่ 7 ใส่ API_URL

เปิด `web/public/config.js` ด้วย Notepad วาง URL ระหว่างเครื่องหมาย `' '` แล้วบันทึก

```js
window.APP_CONFIG = {
  API_URL: 'https://script.google.com/macros/s/xxxxxxxx/exec',
};
```

### ขั้นที่ 8 สร้าง repository

1. ที่ https://github.com กด **+** > **New repository**
2. ตั้งชื่อ เช่น `saraban` เลือก **Public** แล้วกด **Create repository**

> GitHub Pages แบบฟรีต้องเป็น Public: คนอื่นเห็นโค้ดและ API_URL ได้ แต่ไม่เห็นข้อมูล
> เพราะต้องเข้าสู่ระบบก่อน ในโค้ดไม่มีรหัสลับ **ห้ามพิมพ์รหัสผ่านลงในไฟล์ใด ๆ**

### ขั้นที่ 9 อัปโหลดไฟล์

1. ในหน้า repository กดลิงก์ **uploading an existing file**
2. ลากโฟลเดอร์ `web`, `api` และไฟล์ `README.md`, `INSTALL.md` จากเครื่องมาวาง
3. กด **Commit changes**

### ขั้นที่ 10 เปิด Pages (ทำก่อนสร้าง workflow)

**Settings** > **Pages** > ที่ Source เลือก **GitHub Actions**

### ขั้นที่ 11 สร้างไฟล์ในโฟลเดอร์ .github

โฟลเดอร์ที่ขึ้นต้นด้วยจุดมักถูกซ่อนหรือไม่ถูกอัปโหลด จึงให้สร้างบนเว็บ

1. แท็บ **Code** > **Add file** > **Create new file**
2. ช่องชื่อไฟล์ พิมพ์ `.github/workflows/deploy.yml`
3. วางเนื้อหานี้ แล้วกด **Commit changes**

```yaml
name: Deploy to GitHub Pages

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: true

jobs:
  build:
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: web
    steps:
      - uses: actions/checkout@v6
      - uses: actions/setup-node@v6
        with:
          node-version: 22
      - run: npm install --no-audit --no-fund
      - run: npm run build
      - uses: actions/upload-pages-artifact@v5
        with:
          path: web/dist

  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v5
```

4. ทำแบบเดียวกันกับไฟล์ `.gitignore`

```
node_modules/
dist/
*.tsbuildinfo
.env
.env.*
.DS_Store
```

### ขั้นที่ 12 ดูผล

1. แท็บ **Actions** รอจนขึ้นเครื่องหมายถูกสีเขียว (ประมาณ 1-3 นาที)
2. เปิด `https://ชื่อบัญชี.github.io/saraban/`
3. เข้าสู่ระบบด้วย `admin` และรหัสชั่วคราว ระบบจะให้ตั้งรหัสใหม่ (อย่างน้อย 8 ตัว)
4. เพิ่มผู้ใช้คนอื่นที่เมนู **จัดการผู้ใช้**

**ผลที่ควรเห็น:** หน้าค้นหาหนังสือ มีชื่อหน่วยงานด้านบน

ลองนำเข้าหนังสือ 1 ฉบับพร้อมไฟล์ รอ 5-10 นาที แล้วค้นด้วยคำในช่อง "เนื้อหา"

---

## การแก้ปัญหา

| อาการ | วิธีแก้ |
|---|---|
| ลืมรหัส admin | Apps Script > `Setup.gs` > รัน `resetAdminPassword` |
| ผู้ใช้ทั่วไปลืมรหัส | admin กด "รีเซ็ตรหัส" ในหน้าจัดการผู้ใช้ |
| บัญชีถูกล็อก | รอ 15 นาที หรือให้ admin รีเซ็ตรหัส |
| ขึ้น "ยังไม่ได้ตั้งค่า API_URL" | ทำขั้นที่ 7 (แก้ไฟล์บน GitHub ได้โดยกดรูปดินสอ) |
| ขึ้น "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้" | URL ต้องลงท้าย `/exec`, Who has access ต้องเป็น **Anyone** |
| ไม่มีตัวเลือก Anyone | ผู้ดูแล Google Workspace ของหน่วยงานปิดไว้ ให้ขอเปิด หรือใช้บัญชี Gmail ของงาน |
| หน้าเว็บขึ้น 404 หรือว่าง | ตรวจว่า Pages เลือก GitHub Actions แล้วไปแท็บ Actions > Run workflow |
| Actions ขึ้นกากบาทแดง | กดเข้าไปอ่านขั้นที่ผิด ตรวจว่ามีโฟลเดอร์ `web/src` ครบ |
| ค้นเนื้อหาไม่เจอ | รอ 5-10 นาที แล้วรัน `healthCheck` ; ภาพสแกนไม่ชัดอาจอ่านผิด |
| อื่น ๆ | รัน `healthCheck` และดูเมนู **Executions** ใน Apps Script |

---

## การอัปเดต

**ฝั่งเซิร์ฟเวอร์ (URL เดิม)**

1. วางโค้ดใหม่ทับไฟล์เดิม แล้วบันทึก
2. รัน `setup` (เติมคอลัมน์ที่ขาดให้)
3. **Deploy** > **Manage deployments** > กดรูปดินสอ > Version: **New version** > **Deploy**

> อย่าใช้ "New deployment" เพราะจะได้ URL ใหม่

**ฝั่งเว็บ:** แก้หรืออัปโหลดไฟล์ทับบน GitHub ระบบ build ใหม่เอง
ระวังอย่าอัปโหลด `config.js` เปล่าทับค่า API_URL เดิม

---

## การสำรองและกู้คืน

**สำรอง:** ระบบคัดลอกสเปรดชีตทุกวันอาทิตย์ช่วงตี 2 เก็บ 4 ชุดล่าสุดที่ `ไฟล์งานสารบรรณ/สำรองข้อมูล`
สำรองทันทีได้โดยเปิด `Backup.gs` แล้วรัน `weeklyBackup`

> ชุดสำรองมีเฉพาะสเปรดชีต ไม่รวมไฟล์แนบ ควรดาวน์โหลดโฟลเดอร์ `ไฟล์งานสารบรรณ` เก็บไว้เป็นระยะ

**กู้คืนฐานข้อมูล**

1. เปิดโฟลเดอร์สำรอง คลิกขวาชุดที่ต้องการ > **ทำสำเนา**
2. เปิดสำเนา คัดลอกรหัสใน URL ส่วนระหว่าง `/d/` กับ `/edit`
3. Apps Script > **Project Settings** > **Script Properties** > แก้ค่า `SPREADSHEET_ID`
4. รัน `setup` แล้ว `healthCheck`

รหัสผ่านจะกลับไปเป็นค่า ณ วันที่สำรอง (ถ้าเข้าไม่ได้ให้รัน `resetAdminPassword`)

**กู้คืนหนังสือที่ลบ:** ชีต `Documents` ลบค่าในช่อง `deletedAt` ของแถวนั้น

**กู้คืนไฟล์ที่ถูกแทนที่:** อยู่ในถังขยะ Google Drive ประมาณ 30 วัน
