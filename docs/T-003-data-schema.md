# T-003 (B01) — Cấu trúc dữ liệu Sona V3 (Hồ sơ dùng lại ở nhiều phòng)

| Thuộc tính | Giá trị |
|---|---|
| **Mã công việc** | `T-003` (`B01`) |
| **User Story liên quan** | `US-001` (nền tảng cho `US-002` → `US-010`) |
| **Người phụ trách** | Dũng (Backend & Lưu dữ liệu cục bộ) |
| **Đồng bộ theo commit** | `origin/main` · `a145494` (`demos/sona-profile.html`, `demos/SONA-V3.md`) |
| **Khóa `localStorage`** | `sona.profiles.v3` *(giữ tương thích với `sona-profile.html`)* |
| **Phiên bản schema** | `3.0-profile` |
| **File JSON mẫu** | [`sample-session.json`](./sample-session.json) *(ví dụ giả định khớp công thức `sona-profile.html`)* |

> **Lưu ý:** Toàn bộ số liệu trong tài liệu này và [`sample-session.json`](./sample-session.json) là **ví dụ giả định** để thống nhất cấu trúc giữa Long (Frontend), Sơn (7 ca kiểm thử) và Dũng (Web Audio / logic / lưu trữ) — không phải số đo thật.

---

## 1. Vì sao đổi sang `v3.0-profile`?

Trên `origin/main` (`a145494`), `README.md` đã chốt **V3 (`demos/sona-profile.html` + `demos/SONA-V3.md`) là bản mới nhất**:

1. **Hồ sơ âm gắn với ID tài khoản** (không gắn chặt vào 1 phòng): đo một lần, lưu `scores`, `defaultToneHz`, `volumeLevel`, `deviceInfo`, `testedAt`. Rời phòng / đổi phòng / xóa phòng **không làm mất hồ sơ**.
2. **Phòng chỉ quản lý danh sách thành viên theo ID** (`memberships` với 3 trạng thái `pending` / `joined` / `declined` theo V2/V3). Đổi thành viên chỉ tính lại **gợi ý tham khảo** — không tự ý đổi âm đã lưu hay báo thức đã đặt.
3. **Báo thức độc lập theo từng người & thiết bị**: đến giờ, chỉ thiết bị của người đặt phát âm đã lưu; dừng báo thức của người này không ảnh hưởng người khác.
4. **Thử trong phòng (`roomTrials`) là tùy chọn**: 1 máy phát âm đã lưu, các thành viên đã tham gia gửi phản hồi riêng (`true` / `false`).

> **Khắc phục 4 điểm còn thiếu trong bản HTML mô phỏng `sona-profile.html`:**
> - Thay chỉ số mảng (`members: [0,1,2,3]`) bằng **ID ổn định** (`"u-p1"`, `"u-p2"`, ...).
> - Bổ sung `volumeLevel`, `gain`, `deviceInfo`, `testedAt` vào `profile` (đúng quy tắc `SONA-V3.md`).
> - Lưu thêm `alarm.triggerAtMs`, `alarm.status` và `alarmLogs` (phục vụ `T-015` — tải lại vẫn còn phản hồi).
> - Hỗ trợ `profile: null` cho người chưa thử âm (thay vì ép dùng dữ liệu mẫu).

---

## 2. Đặc tả chi tiết từng nhánh dữ liệu

### 2.1 Cấp gốc (`SonaV3Store`)

| Trường | Kiểu | Bắt buộc | Mô tả |
|---|---|---|---|
| `schemaVersion` | `string` | Có | Cố định `"3.0-profile"`. |
| `updatedAt` | `string` | Có | Thời điểm cập nhật gần nhất (ISO 8601). |
| `activeUserId` | `string \| null` | Có | Tài khoản đang xem trên tab/máy hiện tại. |
| `activeRoomId` | `string \| null` | Có | Phòng đang chọn (`null` nếu đang tạo phòng mới). |
| `soundCatalog` | `SoundSample[]` | Có | Danh sách mẫu tần số (`800`, `1200`, `1800`, `2400` Hz) và `NORMAL` (`880 Hz` dùng đối chứng/fallback). |
| `users` | `Record<string, UserRecord>` | Có | Map theo `userId` ổn định (`"u-p1"`, ...). |
| `rooms` | `Record<string, RoomRecord>` | Có | Map theo `roomId` (`"room-402"`, ...). |
| `calibrationSessions` | `CalibrationSession[]` | Có | Lịch sử các phiên tự nghe thử (mỗi tần số 5 lượt ngẫu nhiên, ẩn tên mẫu khi phát). |
| `roomTrials` | `RoomTrial[]` | Có | Lịch sử các lượt “Thử trong phòng” tùy chọn (máy chủ lượt phát, bạn cùng phòng bấm `Có nghe` / `Không nghe`). |
| `recommendations` | `Recommendation[]` | Có | Kết quả gợi ý tham khảo theo `(roomId, userId)` sau khi lọc `>= 4/5`. |
| `alarmLogs` | `AlarmLog[]` | Có | Lịch sử chuông reo và phản hồi `"heard"` / `"no_response"`. |

### 2.2 `users[userId]` — Tài khoản, hồ sơ âm & báo thức riêng

| Nhánh | Trường | Kiểu | Mô tả |
|---|---|---|---|
| Gốc | `id` | `string` | ID duy nhất, ổn định (ví dụ `"u-p1"`). |
| Gốc | `displayLabel` | `string` | Mã hiển thị ẩn danh (`"P1"`, `"P2"`, ...). Khuyến nghị không lưu tên thật khi chạy public. |
| Gốc | `demoAlias` | `string?` | Tên minh họa trong demo (`"An"`, `"Bình"`, `"Chi"`, `"Dũng"`). |
| `profile` | `defaultToneHz` | `number \| null` | Tần số mặc định đã lưu (ví dụ `800`). `null` nếu chưa chọn/chưa thử. |
| `profile` | `volumeLevel` | `string` | Mức âm lượng người dùng tự ghi (không tuyên bố dB). |
| `profile` | `gain` | `number` | Biên độ phát Web Audio API (mức nhỏ, an toàn). |
| `profile` | `deviceInfo` | `string` | Thiết bị/loa đã dùng để thử. |
| `profile` | `testedAt` | `string \| null` | Ngày giờ thử (ISO 8601); `null` nếu chưa đo. |
| `profile` | `trialsPerFreq` | `number` | Số lượt phát cho mỗi tần số (mặc định `5`). |
| `profile` | `scores` | `Record<string, number>` | Số lượt nghe thấy (`0–5`) theo tần số, ví dụ `{ "800": 5, "1200": 4, "1800": 2, "2400": 3 }`. |
| `alarm` | `timeHHMM` | `string` | Giờ đặt dạng `"HH:mm"`, không bị ghi đè khi bấm “Thử sau 5 giây”. |
| `alarm` | `soundToneHz` | `number \| null` | Tần số báo thức đang gắn (mặc định lấy từ `profile.defaultToneHz`). |
| `alarm` | `isFastDemo` | `boolean` | `true` khi chạy chế độ thử nhanh 5 giây. |
| `alarm` | `triggerAtMs` | `number \| null` | Mốc epoch ms để so trực tiếp với `Date.now()`. |
| `alarm` | `status` | `"idle" \| "armed" \| "ringing"` | Trạng thái báo thức hiện tại của riêng người dùng này. |

*(Lưu ý: Nếu người dùng chưa từng tự nghe thử, đặt `profile: null` — app bắt buộc yêu cầu thử âm chứ không mượn hồ sơ của bạn cùng phòng.)*

### 2.3 `rooms[roomId]` — Phòng & thành viên

| Trường | Kiểu | Mô tả |
|---|---|---|
| `id` | `string` | ID duy nhất của phòng (`"room-402"`). |
| `name` | `string` | Tên phòng (`"Phòng 402"`, tối đa 32 ký tự). |
| `ownerId` | `string` | ID chủ phòng (chỉ quản lý mời/gỡ thành viên; không đặt âm hay giờ thay người khác). |
| `createdAt` | `string` | Thời điểm tạo phòng (ISO 8601). |
| `memberships` | `Record<string, Membership>` | Map `userId -> { userId, status, updatedAt }`, với `status`: `"pending" \| "joined" \| "declined"`. |

### 2.4 `calibrationSessions[]` — Phiên tự nghe thử (ẩn tên mẫu)

| Trường | Kiểu | Mô tả |
|---|---|---|
| `id`, `userId`, `mode` | `string` | `mode`: `"self_test"` (V3) hoặc `"shared_room"` (tương thích V1). |
| `status`, `stoppedEarly` | `string`, `boolean` | `"idle" \| "running" \| "stopped" \| "completed"`; bấm Dừng ngay → `stoppedEarly: true`. |
| `volumeLevel`, `deviceInfo`, `createdAt` | `string` | Điều kiện đo để kiểm chứng khi đổi loa/thiết bị. |
| `trials` | `Array<{ turn, freqHz }>` | Danh sách lượt phát đã xáo trộn ngẫu nhiên (4 mẫu × 5 = 20 lượt, hoặc 3 mẫu × 5 = 15 lượt ở V1). **Ẩn `freqHz` trên UI khi đang phát.** |
| `heardTurns` | `number[]` | Các số thứ tự lượt người dùng bấm nghe thấy (mảng rỗng `[]` = 0 lượt hợp lệ). |
| `counts` | `Record<string, number>` | Số lượt nghe thấy từng tần số tính từ `trials` + `heardTurns`. |

### 2.5 `roomTrials[]` — Thử trong phòng (tùy chọn)

- `{ id, roomId, ownerId, toneHz, volumeLevel, status, startedAt, replies }`
- `replies`: map `memberId -> boolean` (`true` = Có nghe, `false` = Không nghe). Chỉ những thành viên khác có `memberships[id].status === "joined"` mới được gửi phản hồi.

### 2.6 `recommendations[]` & `alarmLogs[]`

- **`recommendations[]`**: lưu kết quả gợi ý tham khảo cho `(roomId, userId)` — chỉ so với các thành viên `joined` **có `profile !== null`**, ghi rõ `missingProfilePeerIds` nếu có bạn chưa thử âm, và `fallbackToNormal: true` nếu không có mẫu nào người đặt đạt `>= 4/5`.
- **`alarmLogs[]`**: `{ id, userId, roomId, toneHz, scheduledTime, isFastDemo, rangAt, stoppedAt, status }` với `status: "heard" | "no_response"`.

---

## 3. Mẫu JSON hoàn chỉnh (`Ví dụ giả định`)

File JSON thô tại [`sample-session.json`](./sample-session.json):

```json
{
  "schemaVersion": "3.0-profile",
  "updatedAt": "2026-12-26T11:25:00+07:00",
  "activeUserId": "u-p1",
  "activeRoomId": "room-402",
  "soundCatalog": [
    { "id": "F800", "freqHz": 800, "label": "800 Hz", "gain": 0.15, "durationMs": 1000, "type": "sine" },
    { "id": "F1200", "freqHz": 1200, "label": "1200 Hz", "gain": 0.15, "durationMs": 1000, "type": "sine" },
    { "id": "F1800", "freqHz": 1800, "label": "1800 Hz", "gain": 0.15, "durationMs": 1000, "type": "sine" },
    { "id": "F2400", "freqHz": 2400, "label": "2400 Hz", "gain": 0.15, "durationMs": 1000, "type": "sine" },
    { "id": "NORMAL", "freqHz": 880, "label": "Chuông thường", "gain": 0.25, "durationMs": 1000, "type": "square" }
  ],
  "users": {
    "u-p1": {
      "id": "u-p1",
      "displayLabel": "P1",
      "demoAlias": "An",
      "profile": {
        "defaultToneHz": 800,
        "volumeLevel": "25%",
        "gain": 0.15,
        "deviceInfo": "Laptop P1 (demo mẫu)",
        "testedAt": "2026-12-26T11:00:00+07:00",
        "trialsPerFreq": 5,
        "scores": { "800": 5, "1200": 4, "1800": 2, "2400": 3 }
      },
      "alarm": {
        "timeHHMM": "05:30",
        "soundToneHz": 800,
        "isFastDemo": false,
        "triggerAtMs": null,
        "status": "idle"
      }
    },
    "u-p2": {
      "id": "u-p2",
      "displayLabel": "P2",
      "demoAlias": "Bình",
      "profile": {
        "defaultToneHz": 1200,
        "volumeLevel": "25%",
        "gain": 0.15,
        "deviceInfo": "Điện thoại P2 (demo mẫu)",
        "testedAt": "2026-12-26T11:02:00+07:00",
        "trialsPerFreq": 5,
        "scores": { "800": 3, "1200": 5, "1800": 4, "2400": 2 }
      },
      "alarm": {
        "timeHHMM": "06:45",
        "soundToneHz": 1200,
        "isFastDemo": false,
        "triggerAtMs": null,
        "status": "idle"
      }
    },
    "u-p3": {
      "id": "u-p3",
      "displayLabel": "P3",
      "demoAlias": "Chi",
      "profile": {
        "defaultToneHz": 1800,
        "volumeLevel": "25%",
        "gain": 0.15,
        "deviceInfo": "Điện thoại P3 (demo mẫu)",
        "testedAt": "2026-12-26T11:04:00+07:00",
        "trialsPerFreq": 5,
        "scores": { "800": 2, "1200": 3, "1800": 5, "2400": 4 }
      },
      "alarm": {
        "timeHHMM": "07:00",
        "soundToneHz": 1800,
        "isFastDemo": false,
        "triggerAtMs": null,
        "status": "idle"
      }
    },
    "u-p4": {
      "id": "u-p4",
      "displayLabel": "P4",
      "demoAlias": "Dũng",
      "profile": {
        "defaultToneHz": 2400,
        "volumeLevel": "25%",
        "gain": 0.15,
        "deviceInfo": "Điện thoại P4 (demo mẫu)",
        "testedAt": "2026-12-26T11:06:00+07:00",
        "trialsPerFreq": 5,
        "scores": { "800": 4, "1200": 2, "1800": 3, "2400": 5 }
      },
      "alarm": {
        "timeHHMM": "08:15",
        "soundToneHz": 2400,
        "isFastDemo": false,
        "triggerAtMs": null,
        "status": "idle"
      }
    }
  },
  "rooms": {
    "room-402": {
      "id": "room-402",
      "name": "Phòng 402",
      "ownerId": "u-p1",
      "createdAt": "2026-12-26T11:08:00+07:00",
      "memberships": {
        "u-p1": { "userId": "u-p1", "status": "joined", "updatedAt": "2026-12-26T11:08:00+07:00" },
        "u-p2": { "userId": "u-p2", "status": "joined", "updatedAt": "2026-12-26T11:08:15+07:00" },
        "u-p3": { "userId": "u-p3", "status": "joined", "updatedAt": "2026-12-26T11:08:25+07:00" },
        "u-p4": { "userId": "u-p4", "status": "joined", "updatedAt": "2026-12-26T11:08:35+07:00" }
      }
    }
  },
  "calibrationSessions": [
    {
      "id": "cal-u-p1-001",
      "userId": "u-p1",
      "mode": "self_test",
      "status": "completed",
      "stoppedEarly": false,
      "volumeLevel": "25%",
      "deviceInfo": "Laptop P1 (demo mẫu)",
      "createdAt": "2026-12-26T11:00:00+07:00",
      "trials": [
        { "turn": 1, "freqHz": 1800 },
        { "turn": 2, "freqHz": 800 },
        { "turn": 3, "freqHz": 1200 },
        { "turn": 4, "freqHz": 2400 },
        { "turn": 5, "freqHz": 800 },
        { "turn": 6, "freqHz": 1800 },
        { "turn": 7, "freqHz": 1200 },
        { "turn": 8, "freqHz": 2400 },
        { "turn": 9, "freqHz": 800 },
        { "turn": 10, "freqHz": 1200 },
        { "turn": 11, "freqHz": 1800 },
        { "turn": 12, "freqHz": 800 },
        { "turn": 13, "freqHz": 2400 },
        { "turn": 14, "freqHz": 1200 },
        { "turn": 15, "freqHz": 1800 },
        { "turn": 16, "freqHz": 2400 },
        { "turn": 17, "freqHz": 800 },
        { "turn": 18, "freqHz": 1200 },
        { "turn": 19, "freqHz": 2400 },
        { "turn": 20, "freqHz": 1800 }
      ],
      "heardTurns": [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 17],
      "counts": { "800": 5, "1200": 4, "1800": 2, "2400": 3 }
    }
  ],
  "roomTrials": [
    {
      "id": "rt-402-001",
      "roomId": "room-402",
      "ownerId": "u-p1",
      "toneHz": 800,
      "volumeLevel": "25%",
      "status": "completed",
      "startedAt": "2026-12-26T11:12:00+07:00",
      "replies": { "u-p2": true, "u-p3": false, "u-p4": true }
    }
  ],
  "recommendations": [
    {
      "roomId": "room-402",
      "userId": "u-p1",
      "comparedPeerIds": ["u-p2", "u-p3", "u-p4"],
      "missingProfilePeerIds": [],
      "recommendedToneHz": 800,
      "ownerScore": 5,
      "peerTotalScore": 9,
      "peerMaxTotal": 15,
      "fallbackToNormal": false,
      "tieBreakStep": null,
      "reason": "Trong các mẫu P1 nghe ≥ 4/5 (800 Hz và 1200 Hz), 800 Hz có tổng lượt nghe của 3 bạn thấp hơn (9/15 so với 10/15). Gợi ý tham khảo, đo khi đang thức.",
      "computedAt": "2026-12-26T11:10:00+07:00"
    }
  ],
  "alarmLogs": [
    {
      "id": "log-001",
      "userId": "u-p1",
      "roomId": "room-402",
      "toneHz": 800,
      "scheduledTime": "05:30",
      "isFastDemo": false,
      "rangAt": "2026-12-26T11:15:00+07:00",
      "stoppedAt": "2026-12-26T11:15:04+07:00",
      "status": "heard"
    }
  ]
}
```

---

## 4. Quy tắc kiểm tra dữ liệu & quyền riêng tư (`SONA-V3.md`)

1. **Độc lập hồ sơ & phòng:** Xóa phòng hoặc gỡ thành viên chỉ sửa `rooms[roomId]`, tuyệt đối không xóa `users[userId].profile`.
2. **Không tự ghi đè âm đã lưu / báo thức đã đặt:** Hàm `computeRoomRecommendation` chỉ trả gợi ý tham khảo; người dùng phải chủ động bấm chọn mới cập nhật `profile.defaultToneHz`.
3. **Không mượn hồ sơ của người khác:** Thành viên có `profile === null` được đưa vào `missingProfilePeerIds` (khi so sánh) và không được đặt báo thức bằng âm của bạn cùng phòng.
4. **Độc lập báo thức:** Chỉ thiết bị của `userId` có `alarm.triggerAtMs <= Date.now()` được reo. Dừng báo thức chỉ cập nhật `users[userId].alarm` và thêm 1 bản ghi vào `alarmLogs`.
5. **Trung thực dữ liệu & an toàn:**
   - Khác biệt loa, âm lượng và vị trí khiến gợi ý giữa các hồ sơ chỉ mang tính **tham khảo khi đang thức**.
   - Không ghi âm giọng nói, không lưu mật khẩu hay tên thật khi public, không tuyên bố số dB.
6. **Quy tắc xử lý hòa (`T-008` giữ nguyên):** Lọc `owner >= 4/5` → tổng điểm các bạn `joined` thấp nhất → `owner` cao hơn → `max(peer)` thấp hơn → `gain` nhỏ hơn → thứ tự đầu trong `soundCatalog`.

---

## 5. Contract hàm JavaScript dùng chung (cho Long, Dũng & Sơn)

```js
// Quản lý kho localStorage ("sona.profiles.v3")
loadStore()                                              // -> SonaV3Store
saveStore(store)                                         // -> void
clearStore()                                             // -> void

// Phòng & thành viên (V3)
createRoom(store, { ownerId, name })
inviteMember(store, { roomId, userId })                  // status: "pending"
respondInvite(store, { roomId, userId, accept })         // "joined" | "declined"
removeMember(store, { roomId, userId })                  // giữ nguyên profile của userId

// T-006: Tự nghe thử & lưu hồ sơ
buildShuffledTrials(freqList, repeatsPerFreq = 5)
computeUserCounts(trials, heardTurns, freqList)
saveUserProfile(store, userId, { scores, defaultToneHz, volumeLevel, gain, deviceInfo })

// T-008 & T-010: Chọn âm & kiểm chứng (dùng được cho cả V1 và V3!)
selectBestSound(countsBySample, setterId, soundCatalog)
computeRoomRecommendation(store, { roomId, userId })
verifyAgainstNormal(verifCounts, candidateId, setterId)

// T-012 & T-015: Hẹn giờ độc lập & lưu phản hồi
scheduleAlarm(store, userId, { timeHHMM, fastDemo })
stopAlarm(store, userId, status = "heard")               // ghi vào alarmLogs
```

---

## 6. Ánh xạ nhanh V1 ↔ V2 ↔ V3 (giữ đồng nhất với Backlog)

| Phiên bản trên `main` | Demo & Spec | Khác biệt dữ liệu cốt lõi | Ghi chú |
|---|---|---|---|
| **V1** (`sona-demo.html`) | `demos/sona-flow.html` | 1 laptop, 3 mã, 1 người đặt chuông, vòng đối chứng chuông thường 10 lượt | Khớp Proposal CP1 & 7 ca kiểm tra gốc (`T-014`). |
| **V2** (`sona-room.html`) | `demos/SONA-V2.md` | 4 tài khoản riêng trong 1 phòng, báo thức riêng, lời mời 3 trạng thái | Đã gộp vào `memberships` và `roomTrials` của V3. |
| **V3** (`sona-profile.html`) | `demos/SONA-V3.md` | **Hồ sơ lưu theo ID tài khoản, dùng lại qua nhiều phòng** | **Bản mới nhất trên `origin/main` (`a145494`).** |

*(Lưu ý khi làm `T-014`: vẫn chạy đầy đủ 7 ca kiểm tra của `selectBestSound` & `verifyAgainstNormal` trên bảng `counts` cùng định dạng — tương thích 100% với cả V1 lẫn V3.)*
