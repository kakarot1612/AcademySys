export default {
  id: 'secplus-concepts',
  exam: 'SECPLUS',
  domain: 'General Security Concepts',
  title: 'Khái niệm bảo mật nền tảng',
  summary: 'Bộ ba CIA Triad, khung AAA, kiến trúc Zero Trust, phân loại Security Controls, quy trình Change Management và Gap Analysis trong Security+ SY0-701.',
  order: 1,
  sections: [
    {
      heading: 'CIA Triad, Non-Repudiation và Khung AAA',
      body: `**CIA Triad** là nền tảng của mọi chương trình an ninh thông tin, kết hợp thêm **Non-Repudiation** (chống chối bỏ) để hoàn thiện bảo đảm giao dịch.

| Thuộc tính | Định nghĩa | Cơ chế bảo vệ tiêu biểu |
|---|---|---|
| **Confidentiality** (Bảo mật) | Chỉ chủ thể được ủy quyền mới đọc được dữ liệu | Encryption (AES, TLS), Access Control (RBAC), Steganography, Data Masking |
| **Integrity** (Toàn vẹn) | Dữ liệu không bị sửa đổi trái phép khi lưu trữ hoặc truyền | Hashing (SHA-256), HMAC, Digital Signatures, File Integrity Monitoring (FIM) |
| **Availability** (Sẵn sàng) | Hệ thống và dữ liệu luôn truy cập được khi cần | Redundancy, RAID, Load Balancing, Clustering, UPS, DDoS Mitigation, Backups |
| **Non-Repudiation** (Chống chối bỏ) | Người gửi/thực hiện không thể phủ nhận hành động đã làm | Digital Signatures (ký bằng Private Key), Audit Logs bất biến (WORM) |

### Khung AAA (Authentication, Authorization, Accounting)
- **Identification**: Khai báo danh tính (ví dụ: nhập username \`alice\`).
- **Authentication (AuthN)**: Chứng minh danh tính (password, OTP, certificate, biometric).
- **Authorization (AuthZ)**: Xác định quyền hạn sau khi đã xác thực (ACL, RBAC, NTFS permissions).
- **Accounting (Auditing)**: Ghi nhận mọi hoạt động để truy vết và tuân thủ (Syslog, SIEM, RADIUS/TACACS+ accounting).

\`\`\`bash
# Ví dụ cấu hình AAA cơ bản trên thiết bị mạng Cisco IOS
aaa new-model
aaa authentication login default group tacacs+ local
aaa authorization exec default group tacacs+ local
aaa accounting exec default start-stop group tacacs+
\`\`\`

> **Lưu ý thi SY0-701:** Nếu đề hỏi về việc ngăn chặn sửa đổi trái phép dữ liệu → **Integrity** (Hashing/HMAC). Nếu đề hỏi chứng minh nguồn gốc và không thể chối bỏ → **Non-Repudiation** (Digital Signature). Hashing đơn thuần chỉ đảm bảo Integrity, **không** đảm bảo Confidentiality hay Non-Repudiation.`
    },
    {
      heading: 'Phân loại Security Controls (Categories & Types)',
      body: `CompTIA Security+ SY0-701 phân loại biện pháp kiểm soát bảo mật theo 2 chiều độc lập: **Category** (Bản chất triển khai) và **Control Type** (Chức năng vận hành).

### 1. Theo Category (4 nhóm)
| Category | Mô tả | Ví dụ thực tế |
|---|---|---|
| **Technical** (Logical) | Triển khai bằng phần cứng, phần mềm hoặc firmware | Firewall, IDS/IPS, Antivirus/EDR, Encryption, ACL, MFA |
| **Managerial** (Administrative) | Chính sách, quy trình, quản trị rủi ro | Security Policy, Risk Assessment, SOP, Background Checks |
| **Operational** | Do con người thực hiện hằng ngày | Security Awareness Training, Guards tuần tra, Patch Review, Change Board |
| **Physical** | Bảo vệ môi trường vật lý và tài sản | Hàng rào (Fencing), Bollards, Access Control Vestibule (Mantrap), CCTV, Badge Reader, Faraday Cage |

### 2. Theo Control Type (6 chức năng)
| Control Type | Mục tiêu | Ví dụ |
|---|---|---|
| **Preventive** | Ngăn chặn sự cố trước khi xảy ra | Firewall rule deny, MFA, Encryption, Access Control Vestibule, Guardrails |
| **Deterrent** | Răn đe, làm nản lòng kẻ tấn công | Biển cảnh báo, CCTV dễ thấy, Splash screen đăng nhập, Hàng rào dây thép gai |
| **Detective** | Phát hiện và cảnh báo khi/sau khi sự cố xảy ra | IDS, SIEM alerts, Audit logs, Motion sensors, CCTV ghi hình |
| **Corrective** | Khắc phục và khôi phục về trạng thái an toàn | Restore backup, Patching lỗ hổng, Cách ly endpoint nhiễm malware, IPS chặn gói |
| **Compensating** | Biện pháp thay thế tạm thời khi kiểm soát chính chưa áp dụng được | Dùng WAF/Virtual Patching cho legacy app không thể cập nhật OS; tách VLAN cho máy y tế cũ |
| **Directive** | Chỉ dẫn hành vi tuân thủ theo quy định | Biển báo "Authorized Personnel Only", Acceptable Use Policy (AUP), SOP bắt buộc |

> **Lưu ý thi SY0-701:** Một biện pháp có thể thuộc nhiều loại tùy góc nhìn, nhưng đề thi sẽ gắn với tình huống cụ thể: *Access Control Vestibule (Mantrap)* ngăn tailgating là **Physical + Preventive**; *biển báo cấm vào* là **Physical/Operational + Directive/Deterrent**; *dùng phân đoạn mạng riêng cho thiết bị legacy không vá được* là **Compensating Control**.`
    },
    {
      heading: 'Kiến trúc Zero Trust (NIST SP 800-207)',
      body: `**Zero Trust Architecture (ZTA)** loại bỏ hoàn toàn khái niệm "mạng nội bộ đáng tin cậy" (*implicit trust*). Nguyên tắc cốt lõi: **"Never trust, always verify"** — mọi yêu cầu truy cập đều phải xác thực, ủy quyền và mã hóa bất kể xuất phát từ trong hay ngoài mạng.

### Hai mặt phẳng của Zero Trust
| Mặt phẳng | Thành phần | Vai trò |
|---|---|---|
| **Control Plane** | **Adaptive Identity** | Đánh giá ngữ cảnh danh tính (user, vị trí, thiết bị, rủi ro) liên tục |
| | **Threat Scope Reduction** | Giảm bề mặt tấn công thông qua microsegmentation và least privilege |
| | **Policy-Driven Access Control** | Quy tắc truy cập động dựa trên thuộc tính (ABAC) |
| | **Policy Engine (PE)** | Bộ não quyết định cho phép / từ chối / thu hồi quyền dựa trên Trust Algorithm |
| | **Policy Administrator (PA)** | Ra lệnh cho PEP thiết lập hoặc ngắt kết nối, cấp session token |
| **Data Plane** | **Implicit Trust Zones** | Vùng tin cậy tối thiểu (chỉ sau khi đã đi qua PEP) |
| | **Subject / System** | Người dùng, thiết bị, ứng dụng gửi yêu cầu |
| | **Policy Enforcement Point (PEP)** | Điểm thực thi quyết định của PA (ví dụ: ZTNA Gateway, Proxy, Agent) |

\`\`\`text
[Subject / Device] ---> [PEP (Data Plane)] <===(Decision)=== [PA] <---> [PE (Control Plane)]
                              |                                              ^
                              v (Allow if verified)                          | (Telemetry, SIEM,
                     [Protected Resource]                           CDM, Threat Intel, PKI)
\`\`\`

### Các trụ cột triển khai Zero Trust
- **Continuous Verification**: Đánh giá lại độ tin cậy theo từng phiên và sự thay đổi posture của thiết bị.
- **Microsegmentation**: Cô lập workload đến từng VM/container để chặn di chuyển ngang (lateral movement).
- **Assume Breach**: Thiết kế hệ thống với giả định kẻ tấn công đã ở bên trong mạng.

> **Lưu ý thi SY0-701:** Nhớ phân biệt **Control Plane** (Policy Engine + Policy Administrator quyết định) và **Data Plane** (Subject + PEP thực thi đường truyền dữ liệu). PEP là nơi trực tiếp cho phép hoặc chặn lưu lượng.`
    },
    {
      heading: 'Change Management và Bảo mật vật lý (Physical Security)',
      body: `**Change Management** là quy trình kiểm soát mọi thay đổi trên hệ thống sản xuất nhằm tránh gián đoạn dịch vụ (downtime), cấu hình sai (misconfiguration) và lỗ hổng bảo mật mới.

### Quy trình Change Management chuẩn
1. **Change Request (RFC)**: Mô tả mục đích, phạm vi, phân tích tác động (Impact Analysis).
2. **Approval (CAB)**: Hội đồng Change Advisory Board đánh giá rủi ro và phê duyệt.
3. **Testing & Sandbox**: Thử nghiệm thay đổi trên môi trường staging/dev trước khi lên production.
4. **Maintenance Window & Notification**: Lên lịch thực hiện ngoài giờ cao điểm và thông báo cho các bên liên quan (Stakeholders).
5. **Backout / Rollback Plan**: Kế hoạch hoàn tác bắt buộc nếu thay đổi thất bại.
6. **Implementation & Verification**: Triển khai, kiểm tra hoạt động và cập nhật tài liệu (**Standard Operating Procedure - SOP**, sơ đồ mạng, CMDB).

### Bảo mật vật lý & Các khái niệm đánh lừa (Deception)
- **Physical Security**: Bollards (chống xe lao vào), Access Control Vestibule (2 cửa khóa liên động chống tailgating), Lighting, CCTV, Motion Detectors (Infrared/Microwave), Electronic Locks, Cable Locks, USB Data Blockers.
- **Deception & Disruption Technologies**:
  - **Honeypot**: Một hệ thống mồi nhử đơn lẻ để thu hút và ghi nhận hành vi kẻ tấn công.
  - **Honeynet**: Mạng gồm nhiều honeypot mô phỏng hạ tầng thật.
  - **Honeyfile**: Tệp giả (ví dụ \`passwords.xlsx\`) kích hoạt cảnh báo ngay khi bị truy cập.
  - **Honeytoken**: Dữ liệu giả (API key giả, tài khoản giả, bản ghi DB giả) giúp phát hiện rò rỉ dữ liệu.

> **Lưu ý thi SY0-701:** Trước khi áp dụng một thay đổi khẩn cấp hoặc thay đổi lớn lên production, luôn phải có **Approval (CAB)**, kiểm thử trên môi trường test, và chuẩn bị sẵn **Backout/Rollback Plan**. Nếu một thay đổi phá hỏng kết nối, tài liệu cần tham chiếu ngay là Backout Plan.`
    },
    {
      heading: 'Gap Analysis và Đánh giá trưởng thành bảo mật',
      body: `**Gap Analysis** (Phân tích khoảng cách) là quá trình so sánh trạng thái bảo mật hiện tại (*Current State / Baseline*) của tổ chức với trạng thái mục tiêu (*Target State / Standard*) như NIST CSF, ISO 27001, hoặc CIS Controls.

| Bước | Hoạt động | Kết quả đầu ra |
|---|---|---|
| **1. Xác định chuẩn đích** | Chọn framework/quy định cần đạt (NIST CSF, PCI-DSS, HIPAA) | Target Security Posture |
| **2. Đánh giá hiện trạng** | Rà soát kiểm soát kỹ thuật, chính sách, phỏng vấn, quét lỗ hổng | Current Baseline Report |
| **3. Xác định khoảng cách** | Liệt kê các điểm thiếu hụt hoặc chưa đạt yêu cầu | Gap Register |
| **4. Ưu tiên & Lộ trình** | Xếp hạng theo mức độ rủi ro, chi phí, nguồn lực | Remediation Roadmap / Action Plan |

### Các khái niệm liên quan trong thiết kế bảo mật
- **Defense in Depth (Layered Security)**: Kết hợp nhiều lớp kiểm soát độc lập (Physical → Network → Host → Application → Data) để một lớp bị xuyên thủng không làm sụp đổ toàn hệ thống.
- **Security by Design**: Tích hợp bảo mật ngay từ giai đoạn thiết kế phần mềm/hạ tầng thay vì chắp vá sau.
- **Fail-Safe / Fail-Closed vs Fail-Open**:
  - **Fail-Closed (Fail-Secure)**: Khi thiết bị lỗi, chặn toàn bộ truy cập (ví dụ: Firewall doanh nghiệp ưu tiên Confidentiality).
  - **Fail-Open**: Khi thiết bị lỗi, cho phép đi qua (ví dụ: cửa thoát hiểm khi mất điện hoặc IPS trên mạng ưu tiên Availability cao).

> **Lưu ý thi SY0-701:** **Gap Analysis** luôn xoay quanh việc so sánh *nơi tổ chức đang đứng* với *nơi tổ chức cần đạt tới* theo một chuẩn hoặc mục tiêu kinh doanh cụ thể.`
    },
  ],
  keyCommands: [
    { cmd: 'aaa new-model', desc: 'Kích hoạt khung AAA trên thiết bị mạng Cisco IOS' },
    { cmd: 'sha256sum file.iso', desc: 'Tính giá trị hash SHA-256 trên Linux để kiểm tra Integrity của tệp' },
    { cmd: 'Get-FileHash -Algorithm SHA256 file.iso', desc: 'Tính mã băm SHA-256 trên Windows PowerShell để xác minh toàn vẹn' },
    { cmd: 'aide --check', desc: 'Chạy công cụ File Integrity Monitoring (AIDE) phát hiện tệp hệ thống bị sửa đổi' },
    { cmd: 'chmod 640 /etc/app/config.yml', desc: 'Áp dụng nguyên tắc Least Privilege lên quyền tệp trên Linux' },
    { cmd: 'chown root:secops /var/log/audit.log', desc: 'Gán chủ sở hữu và nhóm được ủy quyền cho tệp log bảo mật' },
    { cmd: 'iptables -P INPUT DROP', desc: 'Cấu hình chính sách mặc định chặn (Implicit Deny / Fail-Closed) trên Linux firewall' },
    { cmd: 'git diff --stat main..feature/sec-patch', desc: 'Xem trước phạm vi thay đổi trong quy trình Change Management' },
    { cmd: 'auditctl -w /etc/passwd -p wa -k identity_change', desc: 'Thiết lập giám sát (Detective/Accounting) mọi thao tác ghi/thay đổi trên /etc/passwd' },
  ],
  quiz: [
    {
      q: 'Một quản trị viên hệ thống sử dụng chữ ký số (Digital Signature) để ký lên bản vá phần mềm trước khi phát hành cho khách hàng. Hai thuộc tính bảo mật nào được đảm bảo trực tiếp bởi cơ chế này? (Chọn 2)',
      options: [
        'Confidentiality',
        'Integrity',
        'Availability',
        'Non-Repudiation',
        'Obfuscation',
      ],
      answer: [1, 3],
      explain: 'Chữ ký số sử dụng hash để đảm bảo dữ liệu không bị sửa đổi (Integrity) và dùng Private Key của người ký để chứng minh nguồn gốc, không thể chối bỏ (Non-Repudiation). Chữ ký số không mã hóa nội dung nên không đảm bảo Confidentiality.',
    },
    {
      q: 'Doanh nghiệp đang vận hành một máy chủ ứng dụng kế toán cũ (legacy) không còn được nhà cung cấp hỗ trợ bản vá bảo mật. Đội ngũ bảo mật quyết định đặt một Web Application Firewall (WAF) phía trước và tách máy chủ này vào một VLAN cô lập. Đây là loại kiểm soát nào?',
      options: [
        'Deterrent control',
        'Compensating control',
        'Directive control',
        'Corrective control',
      ],
      answer: 1,
      explain: 'Compensating control (kiểm soát bù đắp) được áp dụng khi không thể triển khai biện pháp kiểm soát chính (như vá lỗi OS/app), giúp giảm thiểu rủi ro tương đương.',
    },
    {
      q: 'Trong kiến trúc Zero Trust (NIST SP 800-207), thành phần nào nằm trong Data Plane và trực tiếp thực thi việc cho phép hoặc chặn kết nối giữa người dùng và tài nguyên?',
      options: [
        'Policy Engine (PE)',
        'Policy Administrator (PA)',
        'Policy Enforcement Point (PEP)',
        'Adaptive Identity Controller',
      ],
      answer: 2,
      explain: 'Policy Enforcement Point (PEP) nằm ở Data Plane, trực tiếp thiết lập, giám sát và ngắt kết nối dựa trên lệnh từ Policy Administrator (Control Plane).',
    },
    {
      q: 'Một tổ chức lắp đặt hệ thống Access Control Vestibule (Mantrap) tại lối vào trung tâm dữ liệu để ngăn chặn hành vi tailgating. Biện pháp này thuộc nhóm và loại kiểm soát nào?',
      options: [
        'Physical và Preventive',
        'Operational và Detective',
        'Technical và Deterrent',
        'Managerial và Directive',
      ],
      answer: 0,
      explain: 'Access Control Vestibule là rào cản vật lý (Physical) có chức năng ngăn chặn truy cập trái phép trước khi xảy ra (Preventive).',
    },
    {
      q: 'Trước khi nâng cấp firmware cho cụm firewall lõi vào cuối tuần, kỹ sư bảo mật cần đảm bảo điều gì trong quy trình Change Management để có thể khôi phục nhanh nếu gặp sự cố nghiêm trọng?',
      options: [
        'Tắt toàn bộ hệ thống SIEM trong thời gian bảo trì',
        'Chuẩn bị và kiểm chứng Backout/Rollback Plan',
        'Bỏ qua phê duyệt CAB để tiết kiệm thời gian',
        'Triển khai trực tiếp lên cả hai node Active và Standby cùng lúc',
      ],
      answer: 1,
      explain: 'Backout/Rollback Plan là thành phần bắt buộc trong Change Management để đưa hệ thống về trạng thái ổn định ban đầu nếu thay đổi gây lỗi.',
    },
    {
      q: 'Một chuyên viên bảo mật tạo một tệp giả tên là `CEO_Passwords_2026.xlsx` đặt trong thư mục dùng chung và cấu hình SIEM gửi cảnh báo ưu tiên cao ngay khi có ai mở tệp này. Đây là kỹ thuật nào?',
      options: [
        'Honeynet',
        'Honeyfile',
        'Data Loss Prevention',
        'File Integrity Monitoring',
      ],
      answer: 1,
      explain: 'Honeyfile là tệp tin mồi nhử được thiết kế để hấp dẫn kẻ tấn công hoặc insider tò mò; mọi truy cập vào tệp đều là dấu hiệu xâm nhập rõ ràng.',
    },
    {
      q: 'Hoạt động nào mô tả chính xác nhất về Gap Analysis?',
      options: [
        'Đo lường băng thông tối đa giữa hai site để lập kế hoạch dự phòng',
        'So sánh trạng thái kiểm soát bảo mật hiện tại với chuẩn mục tiêu như NIST CSF hoặc ISO 27001',
        'Quét tìm các cổng mạng đang mở trên tường lửa biên',
        'Kiểm thử xâm nhập hộp đen (Black-box Penetration Testing) vào ứng dụng web',
      ],
      answer: 1,
      explain: 'Gap Analysis so sánh hiện trạng (Current State) với chuẩn mực/mục tiêu mong muốn (Target State) để xác định điểm thiếu hụt và lập kế hoạch khắc phục.',
    },
    {
      q: 'Trong khung AAA, quá trình xác minh xem người dùng đã đăng nhập có được phép chạy lệnh `show running-config` hay không thuộc bước nào?',
      options: [
        'Identification',
        'Authentication',
        'Authorization',
        'Accounting',
      ],
      answer: 2,
      explain: 'Authorization (ủy quyền) xác định các quyền và hành động cụ thể mà một chủ thể đã xác thực được phép thực hiện.',
    },
    {
      q: 'Những biện pháp nào sau đây được phân loại là Detective Controls? (Chọn 2)',
      options: [
        'Hệ thống phát hiện xâm nhập (IDS)',
        'Chính sách mật khẩu phức tạp (Password Policy)',
        'Cảnh báo từ SIEM khi phát hiện đăng nhập bất thường',
        'Khóa cáp chống trộm laptop (Cable Lock)',
        'Tường lửa chặn cổng TCP 23 (Telnet)',
      ],
      answer: [0, 2],
      explain: 'IDS và cảnh báo SIEM phát hiện hành vi bất thường/xâm nhập (Detective). Password policy là Managerial/Preventive; Cable Lock và Firewall block là Preventive.',
    },
    {
      q: 'Một hệ thống khóa cửa điện tử tại phòng máy chủ được thiết kế theo cơ chế "Fail-Open" khi xảy ra hỏa hoạn và mất điện. Mục tiêu chính của thiết kế này là gì?',
      options: [
        'Ưu tiên bảo mật vật lý tài sản hơn mọi yếu tố khác',
        'Đảm bảo an toàn tính mạng con người (Life Safety) có thể thoát hiểm',
        'Ngăn chặn nhân viên mang thiết bị ra khỏi phòng máy chủ',
        'Đảm bảo tính toàn vẹn dữ liệu trên máy chủ lưu trữ',
      ],
      answer: 1,
      explain: 'Fail-Open mở khóa cửa khi mất điện hoặc báo cháy để nhân sự bên trong có thể thoát hiểm an toàn — trong an ninh vật lý, an toàn tính mạng (Life Safety) luôn được đặt lên hàng đầu.',
    },
  ],
};
