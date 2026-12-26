# Sona

> Sona giúp người ở ghép phải dậy sớm tìm **mức chuông nhỏ nhất mình vẫn nghe rõ**. Báo thức bắt đầu từ mức đó rồi to dần, thay vì kêu to ngay từ đầu.

- **Đo một lần, khoảng 2 phút.** Bạn nghe 22 lượt to nhỏ khác nhau, Sona tìm ra mức bắt đầu của bạn.
- **Dùng lại ở mọi phòng.** Đổi phòng hay đổi bạn cùng phòng không phải đo lại.
- **Kiểm chứng được.** Cả phòng cùng nghe thử để so mức của bạn với chuông thường.

Sản phẩm dự thi MiniHack 2026 của nhóm GDG6.3ASTRA.

## Team

| Tên | Trường | Vai trò |
|---|---|---|
| Long | HUST | Điều phối, giao diện |
| Sơn | HUST | Kiểm chứng, dùng AI để phát triển |
| Dũng | HUST | Âm thanh, luật, cấu trúc dữ liệu |
| Thảo | HUST | Thiết kế, slide |

## Problem

- **Việc cần làm:** đặt báo thức khi các bạn cùng phòng có giờ dậy khác nhau.
- **Người dùng:** sinh viên ở ký túc xá hoặc trọ ghép phải dậy sớm hơn bạn cùng phòng.
- **Vì sao khó chịu:** chuông to thì phiền cả phòng, chuông nhỏ thì sợ ngủ quên. Không ai biết mức nào là vừa đủ, nên thường chọn to cho chắc.

**Khảo sát người ở ghép: chưa đo.**

| Câu hỏi | Kết quả |
|---|---|
| Số người trả lời | chưa đo |
| Bị chuông của người khác đánh thức trong 7 ngày qua | chưa đo |
| Từng vặn nhỏ hoặc tắt chuông vì sợ phiền bạn cùng phòng | chưa đo |

## Solution

1. **Tự nghe thử.** Bạn chỉnh tới mức vừa đủ nghe. Sona phát bốn mức quanh đó, mỗi mức 5 lượt, trộn thêm 2 lượt im lặng để phát hiện bấm theo cảm tính. Mức bắt đầu là mức nhỏ nhất bạn nghe từ 4/5 lượt mà mọi mức to hơn cũng đạt.
2. **Báo thức to dần.** Chuông bắt đầu từ mức của bạn, to dần trong 30 giây tới một mức trần cố định. Bấm **Đã nghe** thì dừng, không ai bấm thì tự dừng sau 60 giây.
3. **Phòng.** Sona cho biết bao nhiêu bạn có mức bắt đầu nhỏ hơn hoặc bằng mức của bạn. Con số chỉ hiện khi có từ 3 bạn cùng phòng, các bạn đó đều đồng ý chia sẻ, và cả phòng đo cùng thiết bị, cùng âm lượng máy. Sona không nêu tên ai.
4. **Thử trong phòng.** Một máy phát 10 lượt: 5 lượt ở mức của bạn, 5 lượt chuông thường, thứ tự ngẫu nhiên. Từng người nhập riêng, đủ người mới hiện kết quả.

### Trước và sau

| Số lượt nghe thấy | Chuông thường (trước) | Mức của Sona (sau) |
|---|---|---|
| Người đặt chuông | chưa đo | chưa đo |
| Tổng các bạn cùng phòng | chưa đo | chưa đo |

Điều kiện đo (số người, khoảng cách, thiết bị, âm lượng máy, giờ đo): chưa đo.

**Cách so:**
- Chuông thường là **cùng một âm**, luôn phát ở mức trần cố định của Sona và giữ nguyên trong mọi lần đo.
- Máy đặt gần người đặt chuông, như lúc ngủ. **Khoảng cách tới máy góp phần tạo ra kết quả**, không phải chỉ riêng mức phát.
- Mọi người **đang thức** khi đo. Kết quả không cho biết bạn cùng phòng có ngủ tiếp hay không.
- Mức của Sona chỉ được coi là đạt khi người đặt chuông nghe từ 4/5 lượt, không kém chuông thường, và tổng lượt của các bạn thấp hơn. Lần không đạt vẫn được lưu.

## How to Run

- **Cần có:** Node.js 24 (đã thử trên 24.20.0), Git và Chrome.
- **File `.env`:** không cần, vì không có API key.
- **Link chạy thử:** bản dự thi chưa có link, ứng dụng chạy trên máy của bạn.

```bash
git clone https://github.com/blackuser108/GDG6.3ASTRA.git
cd GDG6.3ASTRA
npm install
npm run dev
```

Mở http://localhost:5173 bằng Chrome, bật loa ở mức nhỏ rồi thử theo thứ tự:

1. Tạo hồ sơ, chọn **Tự nghe thử**, kéo tới mức vừa đủ nghe, nghe 22 lượt rồi lưu.
2. Mở **Báo thức**, bấm **Thử sau 5 giây**, chờ chuông to dần rồi bấm **Đã nghe**.
3. Bấm **+ Thêm hồ sơ**, mở **Phòng** để tạo phòng và mời hồ sơ đó.
4. Mở **Thử trong phòng** để so với chuông thường.

Cổng 5173 đang bận thì tắt chương trình đang dùng cổng đó rồi chạy lại.

**Kiểm thử:**

```bash
npm test
node tests/chon-am/run.mjs
```

Các bài kiểm thử dùng **số giả lập** để kiểm tra luật tính, không phải số đo từ người thật.

## Tech Stack

- **Giao diện:** React, Vite, Tailwind CSS, JavaScript
- **Âm thanh:** Web Audio API
- **Lưu trữ:** localStorage của trình duyệt. Không có máy chủ, không có cơ sở dữ liệu.
- **Công nghệ Google trong tính năng chính:** không có

| Thư mục | Nội dung |
|---|---|
| `src/`, `tests/` | **Sản phẩm dự thi** và kiểm thử |
| `docs/` | Phiếu đo để in và ghi chú từng phần. `T-003-data-schema.md` là thiết kế dữ liệu ban đầu, phần hồ sơ đã khác, xem [status-phase-1.md](docs/status-phase-1.md) |
| `demos/` | Các bản mẫu V1, V2, V3 làm trong ngày thi. Bản mẫu chọn âm theo tần số, sản phẩm không còn làm cách này |
| `sona/`, `api/`, `vercel.json` | Bản máy chủ do Long và Dũng làm trong ngày thi, xem ngay dưới. Không thuộc bản dự thi |
| `docs/qa/` | Phiếu đo và báo cáo kiểm thử của bản máy chủ |

**Về bản máy chủ:** Long và Dũng xây một ứng dụng hoàn chỉnh có tài khoản, mật khẩu băm bằng `scrypt`, phiên đăng nhập và phòng dùng chung, lưu bằng SQLite khi chạy trên máy hoặc Vercel Blob khi đưa lên web, kèm bộ kiểm thử riêng. Bản này chọn âm theo tần số, là hướng nhóm theo trước khi chuyển sang mức phát, nên nhóm không nộp nó làm sản phẩm dự thi. Phần tài khoản và máy chủ là nền để sau này mỗi người dùng máy của mình. Muốn xem thì mở https://sona-v3-liard.vercel.app, hoặc chạy `node sona/server.mjs` rồi mở http://127.0.0.1:4317. Kết quả kiểm thử ở [docs/qa/qa-report.md](docs/qa/qa-report.md).

Nhóm bỏ cách chọn theo tần số sau khi tự nghe thử: mọi người đều nghe được cả bốn tần số, nên không có gì để so.

## AI Usage (MANDATORY)

| Công cụ | Dùng vào việc gì |
|---|---|
| Claude Code (Claude Opus 5.6) | Viết phần lớn code, kiểm thử và tài liệu của sản phẩm trong `src/`, `tests/`, `docs/`, gồm cả README này và phiếu đo. Chạy thử trong trình duyệt và đo tín hiệu âm thanh. Hỗ trợ lập kế hoạch |
| Codex | **[Nhóm xác nhận: dùng vào việc gì, hoặc xóa dòng này]** |
| Antigravity | **[Nhóm xác nhận: dùng vào việc gì, hoặc xóa dòng này]** |
| Công cụ dùng cho `demos/`, `sona/`, `api/`, `docs/qa/`, `docs/T-003-data-schema.md`, thiết kế và slide | **[Long, Dũng, Thảo điền]** |

- **Phần của nhóm:** chọn bài toán, quyết định phạm vi và luật, nghe thử bằng tai, đổi hướng từ tần số sang mức phát.
- **AI trong sản phẩm:** không có. Mọi kết quả tính bằng luật cố định viết bằng JavaScript, xem `src/logic/`.

## Pre-existing Code & Templates (MANDATORY)

- **Code viết trước giờ thi:** không có. Commit đầu tiên lúc 08:23 ngày 26/12/2026 chỉ tạo repo với một dòng tên trong README. Code của sản phẩm bắt đầu từ commit `5ca2580` lúc 11:34.
- **Template:** không dùng.
- **Thư viện:** [React và React DOM](https://react.dev), [Vite](https://vite.dev), [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react), [Tailwind CSS và @tailwindcss/vite](https://tailwindcss.com). Phiên bản ghi trong `package.json`. Riêng bản máy chủ dùng thêm [@vercel/blob](https://vercel.com/docs/vercel-blob).
- **Chép từ bản mẫu của chính nhóm** (`demos/sona-profile.html`): hình logo, CSS mặt đồng hồ, bảng màu. Bố cục cũng theo bản mẫu đó.
- **Theo ý tưởng của bản mẫu, viết lại code:** 2 lượt im lặng, luật phòng và chia sẻ, luật tự dừng và lỡ giờ của báo thức.
- **Riêng giao diện bản máy chủ** (`sona/assets/`): font mã nguồn mở Be Vietnam Pro, Outfit, JetBrains Mono (Google Fonts, SIL OFL 1.1) và hình SVG từ bản thiết kế Figma của Thảo.
- **UI kit, bộ icon, file âm thanh có sẵn:** bản dự thi không dùng. Âm được tạo trực tiếp trong trình duyệt.

## Data & Responsibility

**Phần mô phỏng**
- **Nhiều hồ sơ trên một laptop là mô phỏng nhiều người dùng.** Không có đăng nhập, ai dùng máy đó cũng mở được mọi hồ sơ. Phòng và lời mời chỉ nằm trong trình duyệt đó.
- Ứng dụng không cài sẵn dữ liệu mẫu. Số trong `tests/`, `demos/` và `docs/sample-session.json` là giả lập.

**Dữ liệu**
- Lưu trong trình duyệt của bạn, không gửi đi đâu, không thu mic. Nên dùng mã như P1 thay cho tên thật.
- Chia sẻ mức nghe mặc định tắt, và tự tắt lại khi đo mới.

**Giới hạn**
- Chỉ đo khi đang thức, chưa kiểm chứng khi ngủ. Mỗi mức 5 lượt đủ để sàng lọc, chưa đủ để kết luận khoa học.
- Nếu không ai bấm, sau 30 giây chuông của Sona to bằng chuông thường. Thử trong phòng chỉ đo mức bắt đầu, không đo đoạn to dần.
- Mức phát là độ lớn tín hiệu, không phải độ to ngoài đời. Đổi loa, âm lượng máy hoặc chỗ đặt máy thì phải đo lại.
- Chuông chỉ reo khi tab còn mở và máy không ngủ. Tải lại trang thì phải bấm một lần để bật lại âm. **Đừng dùng Sona làm báo thức duy nhất** cho việc quan trọng.
- Sona không phải bài kiểm tra thính lực.

**An toàn:** âm ngắn, có mức trần cố định, có nút dừng ngay. Thử trong phòng chỉ bắt đầu khi mọi người đã đồng ý.

## What's Next

- Thử qua đêm với người tình nguyện, luôn kèm báo thức dự phòng.
- Đo với nhiều phòng, nhiều loại loa và nhiều khoảng cách hơn.
- Làm ứng dụng điện thoại để chuông reo cả khi khóa màn hình, và mỗi người dùng máy của mình.
