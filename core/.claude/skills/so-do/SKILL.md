---
name: so-do
description: Vẽ hoặc cập nhật sơ đồ thiết kế của dự án bằng Mermaid theo docs/15 — C4 (context, container, component), deployment, use case, domain model, ERD, data flow + ranh giới tin cậy, state machine, sequence, activity — đối chiếu với code thật. Dùng khi người dùng nói "vẽ sơ đồ", "diagram", "kiến trúc", "state machine", "sequence", "ERD", "luồng"; và tự dùng khi thay đổi thuộc bảng "khi nào phải cập nhật" của docs/15 mục 4. Không dùng cho sơ đồ trình bày (gửi khách, slide, bản đẹp, HTML/SVG/PNG): việc đó của plugin diagram-design, vẽ lại từ Mermaid (docs/15 mục 6).
---

# Vẽ và cập nhật sơ đồ

Quy chuẩn: `docs/15-so-do-thiet-ke.md` (loại nào, khi nào, đặt ở đâu). Mẫu cho từng loại ở cuối skill này.

## 1. Xác định phạm vi

- Người dùng chỉ ra sơ đồ hay tính năng: làm đúng phần đó.
- "Vẽ sơ đồ dự án" / rà soát: đi qua bảng `docs/15` mục 2, liệt kê sơ đồ **bắt buộc mà còn thiếu hoặc còn tình trạng
  `mẫu`** trong `docs/thiet-ke/README.md`, làm lần lượt.
- Đang trong một thay đổi code: đối chiếu diff với `docs/15` mục 4, chỉ cập nhật sơ đồ bị ảnh hưởng.

## 2. Đọc nguồn sự thật

Vẽ từ code, không từ trí nhớ hay tên gọi đoán. Nguồn theo loại:

| Sơ đồ                 | Đọc                                                                                                 |
| --------------------- | --------------------------------------------------------------------------------------------------- |
| Context, data flow    | `.env.example`, code gọi API/SDK ngoài, webhook, `docs/13`                                          |
| Container, deployment | `stack.json`, cấu hình deploy (Dockerfile, compose, service, cấu hình Workers), CI                  |
| Component             | Cây thư mục tính năng, import giữa các module                                                       |
| Use case              | Kiểm quyền ở server (vai trò, middleware, guard), route/action                                      |
| Domain model, ERD     | Schema/migration (ERD theo **migration mới nhất**, đủ cột khóa, unique, khóa ngoại), kiểu nghiệp vụ |
| State machine         | Enum/cột trạng thái và **mọi chỗ ghi trạng thái** (`UPDATE … SET status`), điều kiện chuyển         |
| Sequence, activity    | Handler/action từ đầu tới cuối: kiểm quyền → validate → đọc → hàm thuần → ghi → gọi ngoài           |

Code không trả lời được (ví dụ ai được duyệt, chuyển trạng thái nào là hợp lệ về nghiệp vụ): hỏi chủ dự án, ghi câu
trả lời vào `docs/14` hoặc ghi chú dưới sơ đồ. Code và ý định lệch nhau: báo ra, **không** vẽ theo ý định như thể code
đã đúng.

## 3. Vẽ

- Theo mẫu ở mục 5; giữ ba lớp màu `person` / `internal` / `external` / `store` cho mọi sơ đồ dạng flowchart.
- Id node bằng tiếng Anh không dấu (`order_service`), nhãn tiếng Việt trong ngoặc kép. Không dùng id trùng từ khóa
  Mermaid (`end`, `graph`, `subgraph`, `class`, `style`, `node`).
- Quá khoảng 15 phần tử thì tách. Ghi mã `NV-…`/`ADR-…` trên mũi tên hay ghi chú chỗ áp dụng.
- Không icon hay emoji trong nhãn. Người: lớp `person` và dòng phụ `<i>Người</i>` (hoặc vai trò cụ thể).
- Mỗi file: một dòng mục đích (câu hỏi sơ đồ trả lời), khối mermaid, bảng giải thích phần tử, dòng **Nguồn sự thật**.
- Sơ đồ của một tính năng: `README.md` trong thư mục code của tính năng. Sơ đồ toàn hệ thống: `docs/thiet-ke/`.
- Cập nhật bảng trong `docs/thiet-ke/README.md` (tình trạng `đúng với code` kèm YC hoặc commit).

## 4. Kiểm và báo cáo

- Từng node, mũi tên, trạng thái, cột đều chỉ ra được chỗ tương ứng trong code (hoặc câu trả lời của chủ dự án).
- Cú pháp: dán khối vào https://mermaid.live hoặc xem preview trên GitHub/VS Code. Sơ đồ không vẽ được là lỗi.
- State machine mới hay đổi: liệt kê cho skill `thiet-ke-test` các ca chuyển hợp lệ (mỗi mũi tên) và bị cấm (cặp không
  có mũi tên mà code có thể bị gọi tới).
- Báo cáo: sơ đồ đã vẽ/cập nhật (đường dẫn), chỗ code lệch ý định, câu hỏi còn mở cho chủ dự án.

## 5. Mẫu

### C4 Component (bên trong một container)

```mermaid
flowchart TB
  route["Route / action<br/><i>Vỏ ngoài</i>"]
  subgraph orders["Tính năng orders"]
    handler["orders/handler<br/><i>kiểm quyền, validate</i>"]
    rules["orders/rules<br/><i>hàm thuần</i>"]
    queries["orders/queries<br/><i>đọc/ghi DB</i>"]
  end
  db[("DB")]
  route --> handler
  handler --> rules
  handler --> queries --> db
  classDef internal fill:#1168bd,stroke:#0b4884,color:#fff
  classDef store fill:#2f7d4a,stroke:#1f5532,color:#fff
  class route,handler,rules,queries internal
  class db store
```

### Use case (Mermaid chưa có loại use case: dùng flowchart, vai trò bên trái)

```mermaid
flowchart LR
  guest["Khách<br/><i>Người</i>"]
  member["Thành viên<br/><i>Người</i>"]
  admin["Quản trị<br/><i>Người</i>"]
  subgraph sys["Hệ thống"]
    uc_view(["Xem sản phẩm"])
    uc_order(["Đặt hàng"])
    uc_cancel(["Hủy đơn của mình"])
    uc_manage(["Duyệt và hủy mọi đơn"])
  end
  guest --> uc_view
  member --> uc_view & uc_order & uc_cancel
  admin --> uc_manage
  classDef person fill:#08427b,stroke:#052e56,color:#fff
  class guest,member,admin person
```

Mỗi mũi tên vai trò → hành động là một ô "được phép" của ma trận quyền; không có mũi tên là "bị chặn" (`docs/12` mục 6).

### Domain model (class)

```mermaid
classDiagram
  class Customer {
    +CustomerId id
    +string name
  }
  class Order {
    +OrderId id
    +OrderStatus status
    +Money total()
  }
  class OrderLine {
    +int quantity
    +Money unitPrice
  }
  Customer "1" --> "0..*" Order : đặt
  Order "1" *-- "1..*" OrderLine : gồm
  note for Order "NV-012: đơn từ 2 triệu giảm 10%"
```

### ERD (theo migration mới nhất)

```mermaid
erDiagram
  customers ||--o{ orders : "đặt"
  orders ||--|{ order_lines : "gồm"
  customers {
    bigint id PK
    text email UK
    timestamptz created_at
  }
  orders {
    bigint id PK
    bigint customer_id FK
    text status
    bigint total_vnd
  }
  order_lines {
    bigint id PK
    bigint order_id FK
    int quantity
    bigint unit_price_vnd
  }
```

### Data flow + ranh giới tin cậy (cho rà soát STRIDE)

```mermaid
flowchart LR
  user["Người dùng<br/><i>Người</i>"]
  subgraph internet["Internet: không tin cậy"]
    browser["Trình duyệt"]
  end
  subgraph app["Ranh giới: server của hệ thống"]
    api["API<br/><i>kiểm quyền + validate tại đây</i>"]
    db[("DB<br/><i>dữ liệu cá nhân</i>")]
  end
  subgraph thirdparty["Bên thứ ba"]
    pay["Cổng thanh toán"]
  end
  user --> browser -->|"form đặt hàng: tên, SĐT, địa chỉ"| api
  api -->|"ghi đơn"| db
  api -->|"số tiền, mã đơn (không gửi thẻ)"| pay
  pay -->|"webhook: kiểm chữ ký"| api
  classDef person fill:#08427b,stroke:#052e56,color:#fff
  classDef internal fill:#1168bd,stroke:#0b4884,color:#fff
  classDef external fill:#8a8a8a,stroke:#5c5c5c,color:#fff
  classDef store fill:#2f7d4a,stroke:#1f5532,color:#fff
  class user person
  class api internal
  class browser,pay external
  class db store
```

Dưới sơ đồ: bảng STRIDE cho mỗi mũi tên vượt ranh giới (giả mạo, sửa dữ liệu, chối bỏ, lộ thông tin, từ chối dịch vụ,
leo quyền) → biện pháp đang có (`file:dòng`) hoặc còn thiếu.

### State machine

```mermaid
stateDiagram-v2
  [*] --> pending : khách đặt hàng
  pending --> confirmed : quản trị xác nhận
  pending --> cancelled : khách hoặc quản trị hủy
  confirmed --> shipping : giao cho vận chuyển
  shipping --> delivered : giao thành công
  shipping --> confirmed : giao thất bại, giao lại
  delivered --> [*]
  cancelled --> [*]
  note right of confirmed : NV-020 không hủy được sau khi xác nhận
```

Dưới sơ đồ: bảng chuyển (từ → đến, sự kiện, ai được làm, điều kiện, `file:dòng` ghi trạng thái).

### Sequence

```mermaid
sequenceDiagram
  autonumber
  actor U as Người dùng
  participant W as Web
  participant A as API
  participant D as DB
  participant P as Cổng thanh toán
  U->>W: Bấm "Thanh toán"
  W->>A: POST /orders/{id}/pay
  A->>A: Kiểm quyền, validate
  A->>D: Đọc đơn (status = confirmed)
  A->>P: Tạo giao dịch
  alt Cổng trả lỗi hoặc quá thời gian
    P-->>A: Lỗi
    A-->>W: 502, đơn giữ nguyên
  else Thành công
    P-->>A: URL thanh toán
    A-->>W: 200 + URL
  end
  P--)A: Webhook kết quả (kiểm chữ ký, chống lặp)
  A->>D: UPDATE status WHERE status = confirmed
```

### Activity (quy trình nhiều vai trò: mỗi vai trò một subgraph)

```mermaid
flowchart TB
  subgraph customer["Khách hàng"]
    a1["Gửi yêu cầu hoàn tiền"]
  end
  subgraph staff["Nhân viên"]
    a2{"Trong 7 ngày?<br/>NV-031"}
    a3["Từ chối, báo lý do"]
    a4["Duyệt"]
  end
  subgraph system["Hệ thống"]
    a5["Gọi cổng thanh toán hoàn tiền"]
    a6["Ghi audit, gửi email"]
  end
  a1 --> a2
  a2 -->|"Không"| a3
  a2 -->|"Có"| a4 --> a5 --> a6
```
