## โครงสร้างโฟลเดอร์ (WebGIS Architecture)

```text
MU_webGIS/
├── index.html                          # หน้าหลัก UI Layout และจุดเริ่มต้น (ES Module Entry)
├── vercel.json                         # ตั้งค่า MIME Type (GeoJSON/JSON) และ Cache บน Vercel
├── assets/
│   └── images/
│       └── salaya-official-plan.jpg    # แปลนพื้นที่ศาลายาฉบับทางการ (แยกจาก Base64)
├── data/
│   ├── mu_salaya_buildings.geojson     # ชั้นข้อมูลอาคารจริง QGIS/OSM (129 features)
│   ├── campus_gates.json               # พิกัดประตูทางเข้าศาลายา 1–6
│   ├── vacant_spaces.json              # ข้อมูลพื้นที่พาณิชย์ว่างพร้อมเช่า 8 จุด
│   └── active_tenants.json             # ข้อมูลผู้เช่าพาณิชย์ปัจจุบัน 24 ราย
├── styles/
│   └── main.css                        # สไตล์หลัก Glassmorphism, MapLibre Popup, Print CSS
└── src/
    ├── main.js                         # จุดเริ่มต้นแอปและเชื่อมต่อเหตุการณ์ (Bootstrap)
    ├── config/
    │   └── mapConfig.js                # ค่าตั้งต้นแผนที่ Basemaps, สีหมวดหมู่, กฎธุรกิจ MCDA
    ├── state/
    │   └── store.js                    # ศูนย์กลาง State และ Data Store
    ├── services/
    │   └── dataService.js              # โหลด GeoJSON/JSON แบบ Async และสร้าง Index ค้นหา
    ├── analysis/
    │   ├── spatialEngine.js            # Haversine, Catchment Buffer, Distance Decay, MCDA
    │   └── financialEngine.js          # คำนวณ EGI, OPEX, NOI, Payback, ROI, NPV
    ├── map/
    │   ├── mapManager.js               # MapLibre GL Init, 2D/3D/Plan View, Basemap Switcher
    │   ├── layerManager.js             # ชั้นข้อมูล Vector/3D Extrusion/Floor Slice/Catchment
    │   └── markerManager.js            # หมุด Pulse พื้นที่ว่าง, ป้ายประตู, Popup & Mouse Events
    ├── ui/
    │   ├── sidebarPanel.js             # แผงซ้าย: ค้นหา, Legend, รายการห้องว่าง
    │   ├── inspectorPanel.js           # แผงขวา: 4 แท็บวิเคราะห์ (Asset/Spatial/Financial/API)
    │   └── modals.js                   # Modal แปลนที่ตั้ง, PDPA (RBAC), รายงานผู้บริหาร
    └── utils/
        └── exporter.js                 # ส่งออก CSV / GeoJSON และนำเข้าไฟล์ QGIS GeoJSON
```
