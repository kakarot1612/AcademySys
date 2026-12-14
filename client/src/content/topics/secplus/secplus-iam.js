export default {
  id: 'secplus-iam',
  exam: 'SECPLUS',
  domain: 'Security Operations',
  title: 'Quản lý danh tính & Truy cập',
  summary: 'IAM, các yếu tố xác thực MFA, SSO & Federation (SAML 2.0, OAuth 2.0, OIDC), Kerberos, LDAP/LDAPS, RADIUS vs TACACS+, các mô hình kiểm soát truy cập (MAC, DAC, RBAC, ABAC), PAM và Least Privilege.',
  order: 8,
  sections: [
    {
      heading: 'Xác thực Đa yếu tố (MFA) và Sinh trắc học',
      body: `**MFA (Multi-Factor Authentication)** yêu cầu ít nhất **2 yếu tố thuộc các nhóm khác nhau** (nhập 2 mật khẩu khác nhau **không** phải MFA).

| Nhóm yếu tố | Tên gọi | Ví dụ thực tế |
|---|---|---|
| **Knowledge** | Something you **know** | Password, PIN, Passphrase |
| **Possession** | Something you **have** | Hardware Token (FIDO2/YubiKey), Smart Card, Authenticator App (TOTP/HOTP), Push Notification |
| **Inherence** | Something you **are** | Vân tay (Fingerprint), Khuôn mặt (Facial), Mống mắt (Iris/Retina), Giọng nói |
| **Location / Action** | Somewhere you **are** / Something you **do** | Geofencing/IP tin cậy, tốc độ gõ phím (Keystroke Dynamics), dáng đi |

### Chỉ số đánh giá sinh trắc học (Biometrics)
- **FAR (False Acceptance Rate)**: Tỷ lệ chấp nhận nhầm kẻ mạo danh (rủi ro bảo mật nghiêm trọng nhất).
- **FRR (False Rejection Rate)**: Tỷ lệ từ chối nhầm người dùng hợp lệ (ảnh hưởng trải nghiệm người dùng).
- **CER / EER (Crossover / Equal Error Rate)**: Điểm giao nhau nơi \`FAR = FRR\`. **CER càng thấp thì hệ thống sinh trắc học càng chính xác**.

> **Lưu ý thi SY0-701:** SMS OTP được xem là yếu tố possession yếu nhất (dễ bị SIM Swapping/Smishing); **FIDO2 / WebAuthn (Hardware Security Key)** có khả năng chống Phishing tốt nhất (*Phishing-Resistant MFA*). Luôn nhớ: **CER càng thấp càng tốt**.`
    },
    {
      heading: 'SSO, Federation: SAML 2.0, OAuth 2.0 và OpenID Connect (OIDC)',
      body: `**Federation** cho phép người dùng sử dụng một danh tính duy nhất từ **Identity Provider (IdP)** để đăng nhập vào nhiều ứng dụng **Service Provider (SP)** thuộc các tổ chức/miền khác nhau thông qua **Single Sign-On (SSO)**.

| Giao thức | Định dạng | Chức năng chính | Ứng dụng phổ biến |
|---|---|---|---|
| **SAML 2.0** | **XML** | **Authentication + Authorization** (Enterprise SSO) | Đăng nhập ứng dụng doanh nghiệp SaaS qua Okta, Entra ID (Azure AD), ADFS |
| **OAuth 2.0** | **JSON** | **Authorization** (Ủy quyền truy cập API có giới hạn — *Delegated Access*) | Cho phép ứng dụng thứ ba đọc lịch Google Calendar mà không cần đưa mật khẩu |
| **OpenID Connect (OIDC)** | **JSON (JWT)** | **Authentication** xây dựng **trên nền OAuth 2.0** | Đăng nhập nhanh trên Web/Mobile ("Sign in with Google / Apple") |

\`\`\`text
Luồng SAML 2.0 cơ bản:
User -> truy cập App (SP) -> chuyển hướng tới IdP -> User xác thực (MFA)
-> IdP ký số SAML Assertion (XML) -> gửi lại SP -> SP xác minh chữ ký -> cấp phiên truy cập
\`\`\`

> **Lưu ý thi SY0-701:** Rất hay hỏi phân biệt bộ ba này:
> - **SAML 2.0** = XML, Enterprise Web SSO.
> - **OAuth 2.0** = **Authorization** (cấp Access Token cho API, không phải giao thức xác thực thuần).
> - **OIDC** = lớp **Authentication** (ID Token dạng JWT) chạy trên OAuth 2.0, tối ưu cho Mobile/Modern Web.`
    },
    {
      heading: 'Kerberos, LDAP/LDAPS và RADIUS vs TACACS+',
      body: `### Giao thức xác thực mạng nội bộ và thư mục
- **Kerberos (TCP/UDP 88)**: Giao thức xác thực mặc định của Windows Active Directory dựa trên **vé (Tickets)** và **KDC (Key Distribution Center)** gồm AS (Authentication Service) + TGS (Ticket Granting Service). Yêu cầu đồng bộ thời gian chặt chẽ (lệch tối đa 5 phút để chống Replay).
  - User đăng nhập → nhận **TGT (Ticket Granting Ticket)** → dùng TGT xin **Service Ticket** truy cập tài nguyên.
- **LDAP / LDAPS**: Truy vấn và quản lý dịch vụ thư mục (Active Directory, OpenLDAP).
  - **LDAP**: Port **389** (plaintext; có thể nâng cấp bằng STARTTLS).
  - **LDAPS**: Port **636** (LDAP over SSL/TLS — mã hóa toàn bộ phiên).

### So sánh RADIUS và TACACS+
| Tiêu chí | RADIUS | TACACS+ (Cisco) |
|---|---|---|
| **Giao thức truyền tải** | **UDP** (1812 Auth, 1813 Acct) | **TCP** (49) |
| **Phạm vi mã hóa** | **Chỉ mã hóa mật khẩu** trong gói Access-Request | **Mã hóa toàn bộ gói tin** (payload) |
| **Tách biệt AAA** | Gộp Authentication & Authorization chung | **Tách riêng** Authentication, Authorization, Accounting (kiểm soát từng lệnh CLI) |
| **Ứng dụng chính** | Truy cập mạng (Wi-Fi 802.1X, VPN, NAC) | Quản trị thiết bị mạng (Network Device Administration: SSH vào Router/Switch) |

> **Lưu ý thi SY0-701:** Nếu đề hỏi giao thức AAA để kiểm soát chi tiết từng lệnh quản trị viên chạy trên router/switch và mã hóa toàn bộ gói tin qua TCP 49 → **TACACS+**. Nếu hỏi xác thực Wi-Fi Enterprise / 802.1X / VPN → **RADIUS**.`
    },
    {
      heading: 'Mô hình Kiểm soát Truy cập (MAC, DAC, RBAC, ABAC) và PAM',
      body: `### So sánh các mô hình Access Control
| Mô hình | Nguyên tắc phân quyền | Ví dụ sử dụng |
|---|---|---|
| **MAC** (Mandatory) | Hệ thống cưỡng chế dựa trên **nhãn phân loại** (Top Secret, Secret) và **clearance**; chủ tệp **không** tự đổi quyền được | Quân đội, chính phủ, SELinux |
| **DAC** (Discretionary) | **Chủ sở hữu (Owner)** tài nguyên tự quyết định ai được truy cập thông qua ACL | Quyền tệp Windows NTFS, Linux \`chmod\` |
| **RBAC** (Role-Based) | Cấp quyền theo **vai trò công việc** (Kế toán, DevOps, HR); dễ quản trị khi nhân viên chuyển bộ phận | Doanh nghiệp, Active Directory Groups, Cloud IAM Roles |
| **ABAC** (Attribute-Based) | Đánh giá **nhiều thuộc tính động** cùng lúc (User + Resource + Action + Environment như thời gian, IP, thiết bị) | Kiến trúc Zero Trust, Cloud Policy (AWS IAM Conditions) |
| **Rule-Based** | Tập quy tắc điều kiện tĩnh (IF-THEN) áp dụng chung | Firewall ACL, Router ACL, giới hạn giờ đăng nhập |

### Nguyên tắc phân quyền & PAM (Privileged Access Management)
- **Least Privilege**: Chỉ cấp đúng quyền tối thiểu cần thiết để hoàn thành công việc.
- **Separation of Duties (SoD)**: Chia nhỏ quy trình nhạy cảm cho ít nhất 2 người (người lập lệnh chuyển tiền khác người phê duyệt) để chống gian lận nội bộ.
- **PAM (Privileged Access Management)**:
  - **Just-in-Time (JIT) Access**: Chỉ cấp quyền quản trị tạm thời trong khoảng thời gian ngắn khi có yêu cầu được duyệt, tránh tài khoản có quyền admin thường trực (*Standing Privileges*).
  - **Password Vaulting & Session Recording**: Tự động xoay vòng mật khẩu tài khoản root/admin và ghi hình toàn bộ thao tác quản trị.
- **Account Lifecycle (Provisioning & Deprovisioning)**: Tự động thu hồi quyền ngay khi nhân viên nghỉ việc; thực hiện **Access Recertification (Audit)** định kỳ để chống hiện tượng **Privilege Creep** (tích tụ quyền cũ khi chuyển phòng ban).

> **Lưu ý thi SY0-701:** Nhân viên chuyển từ phòng Kế toán sang phòng Kinh doanh nhưng vẫn còn quyền truy cập dữ liệu tài chính cũ → **Privilege Creep** (khắc phục bằng rà soát quyền định kỳ / Access Reviews). Quản trị viên chỉ được nâng quyền admin trong 2 giờ để xử lý sự cố rồi tự động thu hồi → **Just-in-Time (JIT) PAM**.`
    },
  ],
  keyCommands: [
    { cmd: 'klist', desc: 'Xem danh sách vé Kerberos (TGT và Service Tickets) đang lưu trong phiên hiện tại' },
    { cmd: 'kinit alice@CORP.LOCAL', desc: 'Yêu cầu cấp vé TGT Kerberos mới từ máy chủ KDC trên Linux/macOS' },
    { cmd: 'ldapsearch -H ldaps://dc01.corp.local:636 -D "cn=admin,dc=corp,dc=local" -W -b "dc=corp,dc=local"', desc: 'Truy vấn thư mục qua giao thức LDAPS đã mã hóa (TCP 636)' },
    { cmd: 'sudo -l', desc: 'Kiểm tra các lệnh đặc quyền cụ thể mà người dùng hiện tại được phép chạy (Least Privilege)' },
    { cmd: 'visudo', desc: 'Chỉnh sửa an toàn tệp cấu hình phân quyền sudoers trên Linux' },
    { cmd: 'Get-ADGroupMember -Identity "Domain Admins"', desc: 'Kiểm toán danh sách tài khoản thuộc nhóm đặc quyền cao nhất trong Active Directory' },
    { cmd: 'tacacs server ISE-TACACS', desc: 'Khai báo máy chủ TACACS+ (TCP 49) phục vụ quản trị thiết bị mạng Cisco' },
    { cmd: 'radius server ISE-RADIUS', desc: 'Khai báo máy chủ RADIUS (UDP 1812/1813) cho xác thực 802.1X/VPN' },
    { cmd: 'setenforce 1', desc: 'Bật chế độ Enforcing cho SELinux (triển khai Mandatory Access Control trên Linux)' },
  ],
  quiz: [
    {
      q: 'Một doanh nghiệp muốn cho phép ứng dụng di động của đối tác truy cập đọc dữ liệu đơn hàng qua REST API thay mặt người dùng mà không yêu cầu người dùng chia sẻ mật khẩu cho đối tác. Giao thức nào được thiết kế chuyên biệt cho mục đích ủy quyền (Authorization) này?',
      options: [
        'SAML 2.0',
        'OAuth 2.0',
        'Kerberos',
        'RADIUS',
      ],
      answer: 1,
      explain: 'OAuth 2.0 là khung ủy quyền (Delegated Authorization) sử dụng Access Token để cấp quyền truy cập API có phạm vi giới hạn mà không lộ mật khẩu người dùng.',
    },
    {
      q: 'Để triển khai xác thực quản trị thiết bị mạng (Router/Switch) với yêu cầu mã hóa toàn bộ gói tin AAA và kiểm soát chi tiết quyền thực thi từng lệnh CLI riêng biệt, giao thức nào phù hợp nhất?',
      options: [
        'RADIUS',
        'TACACS+',
        'LDAP',
        'OIDC',
      ],
      answer: 1,
      explain: 'TACACS+ chạy trên TCP 49, mã hóa toàn bộ payload gói tin và tách biệt hoàn toàn Authentication, Authorization (theo từng lệnh) và Accounting.',
    },
    {
      q: 'Một hệ thống chấm công bằng vân tay được hiệu chỉnh lại độ nhạy khiến nhiều nhân viên hợp lệ phải quét 3-4 lần mới mở được cửa. Chỉ số sinh trắc học nào đã tăng lên trong trường hợp này?',
      options: [
        'FAR (False Acceptance Rate)',
        'FRR (False Rejection Rate)',
        'MTBF (Mean Time Between Failures)',
        'RTO (Recovery Time Objective)',
      ],
      answer: 1,
      explain: 'FRR (False Rejection Rate) là tỷ lệ hệ thống từ chối nhầm người dùng hợp lệ.',
    },
    {
      q: 'Một nhân viên làm việc 5 năm qua 3 phòng ban khác nhau (Hỗ trợ kỹ thuật → Kế toán → Kiểm toán nội bộ) nhưng vẫn còn nguyên quyền chỉnh sửa cơ sở dữ liệu từ vị trí đầu tiên. Hiện tượng này gọi là gì và biện pháp phòng ngừa tốt nhất là gì? (Chọn 2)',
      options: [
        'Privilege Creep (Permission Aggregation)',
        'Container Escape',
        'Thực hiện kiểm toán rà soát quyền định kỳ (Periodic Access Reviews / Recertification)',
        'Tắt xác thực MFA cho nhân viên lâu năm',
        'Chuyển từ RBAC sang DAC',
      ],
      answer: [0, 2],
      explain: 'Tích tụ quyền cũ sau khi chuyển đổi vai trò là Privilege Creep; biện pháp kiểm soát hiệu quả nhất là quy trình Deprovisioning khi chuyển phòng và Access Reviews định kỳ.',
    },
    {
      q: 'Chính sách truy cập đám mây quy định: "Chỉ cho phép người dùng thuộc nhóm `Finance` truy cập ứng dụng `ERP` nếu thiết bị thuộc quản lý công ty, kết nối từ Việt Nam và trong khung giờ 08:00–18:00." Đây là ví dụ của mô hình kiểm soát truy cập nào?',
      options: [
        'DAC (Discretionary Access Control)',
        'MAC (Mandatory Access Control)',
        'ABAC (Attribute-Based Access Control)',
        'Biometric Access Control',
      ],
      answer: 2,
      explain: 'ABAC đánh giá đồng thời nhiều thuộc tính của chủ thể (nhóm Finance), tài nguyên (ERP) và ngữ cảnh môi trường (thiết bị, vị trí địa lý, thời gian).',
    },
    {
      q: 'Cơ chế nào trong giải pháp Privileged Access Management (PAM) giúp loại bỏ các quyền quản trị thường trực (Standing Privileges) bằng cách chỉ cấp quyền admin tạm thời trong 60 phút sau khi có yêu cầu được duyệt?',
      options: [
        'Just-in-Time (JIT) Access',
        'Single Sign-On (SSO)',
        'Key Escrow',
        'Split Tunneling',
      ],
      answer: 0,
      explain: 'Just-in-Time (JIT) PAM cấp đặc quyền tạm thời theo nhu cầu thực tế và tự động thu hồi khi hết thời hạn, giảm thiểu rủi ro khi tài khoản bị xâm chiếm.',
    },
    {
      q: 'Trong môi trường quân đội yêu cầu mọi tài liệu đều gắn nhãn bảo mật (Secret, Top Secret) do hệ thống cưỡng chế chặt chẽ và ngay cả người tạo tệp cũng không được phép tự ý hạ nhãn hay chia sẻ cho người không đủ cấp độ chứng nhận (clearance). Đây là mô hình nào?',
      options: [
        'DAC',
        'RBAC',
        'MAC (Mandatory Access Control)',
        'ABAC',
      ],
      answer: 2,
      explain: 'MAC sử dụng nhãn phân loại và mức clearance do hệ thống/quản trị cưỡng chế tập trung; chủ sở hữu tệp không có quyền tự ý thay đổi.',
    },
    {
      q: 'Một người dùng đăng nhập vào cổng thông tin bằng cách nhập mật khẩu và chạm vào khóa bảo mật phần cứng YubiKey (FIDO2). Hai nhóm yếu tố xác thực nào đang được kết hợp?',
      options: [
        'Knowledge và Inherence',
        'Knowledge và Possession',
        'Possession và Inherence',
        'Location và Inherence',
      ],
      answer: 1,
      explain: 'Mật khẩu là yếu tố Knowledge (something you know), còn khóa phần cứng YubiKey là yếu tố Possession (something you have).',
    },
    {
      q: 'Trong giao thức xác thực Kerberos của Active Directory, thành phần nào cấp vé TGT (Ticket Granting Ticket) và Service Ticket cho máy khách?',
      options: [
        'Certificate Authority (CA)',
        'Key Distribution Center (KDC)',
        'Policy Enforcement Point (PEP)',
        'Reverse Proxy',
      ],
      answer: 1,
      explain: 'KDC (Key Distribution Center) gồm Authentication Service (cấp TGT) và Ticket Granting Service (cấp Service Ticket).',
    },
    {
      q: 'Cổng TCP mặc định nào được sử dụng cho LDAPS (LDAP over SSL/TLS) để bảo vệ thông tin truy vấn thư mục khi truyền qua mạng?',
      options: [
        'TCP 88',
        'TCP 389',
        'TCP 636',
        'TCP 1812',
      ],
      answer: 2,
      explain: 'LDAP không mã hóa dùng TCP 389, còn LDAPS (mã hóa bằng SSL/TLS) dùng cổng mặc định TCP 636.',
    },
  ],
};
