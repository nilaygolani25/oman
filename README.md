# OMAN — 2D Natural Commando Multiplayer Arena

## Features
- **Profile & Natural 3D Commando Avatar**: Customize Head/Cap, Face/Mask (natural skin & beard, goggles, half-mask), Upper Clothes, Bottom Clothes & Shoes. Saved locally on device (zero SQL).
- **ONLINE & OFFLINE Multiplayer (`GAME` Button)**:
  - **ONLINE**: Connect to the WebSocket server (`D:\APK\online-server`) using any Internet / Mobile Data connection, create an online room or enter a Room Number to join from anywhere!
  - **OFFLINE**: Built-in TCP/UDP LAN server & auto-discovery for **Same Wi-Fi / Mobile Hotspot** (HOST -> Room Name + Timer -> Room Code; JOIN -> enter Room Code).
- **Open Natural Farm & Forest Map**: Wide sunlit farm arena with trees, wooden cover partitions, hay bales, wooden watch-decks, and barns.
- **Realistic Weapons & Tap-to-Swap**: Combat Knife, Uzi, MP40, MP5, AK-47, Laser Shooter, and Fire Gun — each with distinct firing movement, projectile graphics, and damage (`100 HP / 5 Hearts`). Tap nearby gun pictures to swap weapons.
- **Qdrant Vector Database (Zero SQL)**: Optional PC/Docker Qdrant sync (`qdrant/docker-compose.yml`).

## Run Online Server (`D:\APK\online-server`)
```powershell
cd D:\APK\online-server
npm install
npm start
```
For worldwide Internet play across different mobile networks, deploy `D:\APK\online-server` to Render/Railway/VPS (`render.yaml` included) and paste its `wss://...` URL in **GAME -> ONLINE**.

## Build Debug APK
```powershell
cd D:\APK
gradle assembleDebug --no-daemon
```
Output APK: `D:\APK\OMAN.apk`
