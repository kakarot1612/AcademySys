export default {
  id: 'secplus-incident-response',
  exam: 'SECPLUS',
  domain: 'Security Operations',
  title: 'Ứng cứu sự cố & Điều tra số',
  summary: 'Vòng đời ứng cứu sự cố (PICERL), diễn tập Tabletop Exercise, điều tra số (Digital Forensics), Order of Volatility, Chain of Custody, Legal Hold, Threat Hunting và chia sẻ IOC/TTP.',
  order: 9,
  sections: [
    {
      heading: 'Vòng đời Ứng cứu Sự cố (Incident Response Lifecycle — PICERL)',
      body: `CompTIA Security+ SY0-701 sử dụng mô hình 6 giai đoạn chuẩn (**PICERL** / NIST SP 800-61) để xử lý sự cố an ninh mạng có bài bản và nhất quán.

| Giai đoạn | Mục tiêu chính | Hành động tiêu biểu |
|---|---|---|
| **1. Preparation** | Sẵn sàng trước khi sự cố xảy ra | Xây dựng IR Plan, thành lập CSIRT, chuẩn bị Jump Bag, Playbooks, thiết lập log/SIEM, đào tạo |
| **2. Identification / Detection** | Phát hiện, xác minh sự cố thật (không phải False Positive) và phân loại phạm vi | Phân tích cảnh báo SIEM/EDR, xác định IOCs, đánh giá mức độ nghiêm trọng (Triage) |
| **3. Containment** | **Ngăn chặn lây lan** sang các hệ thống khác | Ngắn hạn: cô lập host qua EDR, ngắt mạng/VLAN cách ly, khóa tài khoản. Dài hạn: vá tạm thời, đổi mật khẩu dịch vụ |
| **4. Eradication** | **Loại bỏ hoàn toàn** nguyên nhân gốc rễ và dấu vết kẻ tấn công | Xóa malware/persistence, đóng lỗ hổng bị khai thác, reimage hệ thống bị rootkit |
| **5. Recovery** | Khôi phục hệ thống về vận hành bình thường một cách an toàn | Restore từ bản backup sạch, xác minh hoạt động, tăng cường giám sát tái nhiễm |
| **6. Lessons Learned** | Rút kinh nghiệm và cải tiến sau sự cố (*Post-Incident Activity*) | Họp đánh giá (không đổ lỗi), phân tích nguyên nhân gốc (**Root Cause Analysis**), cập nhật chính sách & Playbook |

### Diễn tập Ứng cứu Sự cố
- **Tabletop Exercise**: Các thành viên CSIRT, pháp chế, PR và lãnh đạo ngồi họp thảo luận xử lý một kịch bản giả định trên giấy (chi phí thấp, không ảnh hưởng hệ thống production).
- **Walkthrough / Simulation**: Thực hành chi tiết các bước kỹ thuật trên môi trường giả lập.

> **Lưu ý thi SY0-701:** Luôn nhớ đúng thứ tự **P-I-C-E-R-L**: ngay sau khi xác nhận máy trạm bị nhiễm Ransomware (Identification), bước tiếp theo **lập tức là Containment** (cô lập khỏi mạng để chặn lây lan), **không** phải xóa file hay tắt nguồn ngay.`
    },
    {
      heading: 'Điều tra Số (Digital Forensics) và Order of Volatility',
      body: `**Digital Forensics** là quá trình thu thập, bảo quản và phân tích bằng chứng điện tử sao cho có giá trị pháp lý trước tòa án.

### Order of Volatility (RFC 3227 — Thu thập từ dễ bay hơi nhất trước)
Khi thu thập bằng chứng từ một máy đang chạy, phải lấy dữ liệu theo thứ tự từ **nhanh mất nhất → bền vững nhất**:
1. **CPU Registers & Cache** (biến mất trong tích tắc).
2. **RAM (Memory) & Routing Table / ARP Cache / Process Table / Network Connections** (mất ngay khi tắt nguồn — chứa khóa mã hóa, Fileless Malware, mật khẩu dạng rõ).
3. **Temporary File Systems / Swap / Pagefile**.
4. **Hard Disk / SSD (Non-volatile Storage)**.
5. **Remote Logging & Monitoring Data** (SIEM, Firewall logs).
6. **Physical Configuration & Network Topology**.
7. **Archival Media / Backups** (băng từ, đĩa quang, cold storage).

### Nguyên tắc bảo toàn bằng chứng
- **Write Blocker**: Thiết bị phần cứng/phần mềm chặn mọi thao tác ghi lên ổ đĩa gốc khi tạo bản sao ảnh (**Bit-by-bit Forensic Image** bằng \`dd\` / \`FTK Imager\`).
- **Cryptographic Hashing**: Tính mã băm **SHA-256** ngay khi thu thập ảnh đĩa và kiểm tra lại trước/sau phân tích để chứng minh bằng chứng **không bị thay đổi** (Integrity).
- **Phân tích trên bản sao**: Tuyệt đối chỉ phân tích trên bản sao (working copy), không thao tác trực tiếp trên thiết bị gốc.

\`\`\`bash
# Tạo bản sao ảnh đĩa bit-by-bit và ghi nhận mã băm SHA-256 làm bằng chứng
dd if=/dev/sdb of=/evidence/disk_image.raw bs=4M status=progress
sha256sum /dev/sdb /evidence/disk_image.raw > /evidence/disk_image.sha256
\`\`\`

> **Lưu ý thi SY0-701:** Nếu máy chủ đang chạy có dấu hiệu nhiễm mã độc trong bộ nhớ, **không được rút điện ngay** — phải thu thập **Memory Dump (RAM)** và kết nối mạng trước theo **Order of Volatility**. Luôn tính **Hash (SHA-256)** để chứng minh tính toàn vẹn bằng chứng.`
    },
    {
      heading: 'Chain of Custody, Legal Hold và E-Discovery',
      body: `Để bằng chứng số được tòa án hoặc cơ quan điều tra chấp nhận (*Admissible in Court*), quy trình pháp lý phải chặt chẽ không kém quy trình kỹ thuật.

| Khái niệm | Định nghĩa & Yêu cầu |
|---|---|
| **Chain of Custody (Chuỗi giám sát)** | Tài liệu ghi chép liên tục **ai** thu thập, **khi nào**, **ở đâu**, **cách bảo quản**, và **mọi lần bàn giao** bằng chứng (kèm chữ ký, ngày giờ, mã hash) |
| **Legal Hold (Litigation Hold)** | Lệnh pháp lý yêu cầu tổ chức **tạm dừng mọi chính sách xóa/ghi đè tự động** đối với email, log, tệp tin liên quan đến vụ kiện hoặc điều tra |
| **E-Discovery** | Quá trình xác định, thu thập và cung cấp dữ liệu điện tử (ESI) phục vụ thủ tục tố tụng |
| **First Responder** | Người đầu tiên có mặt xử lý hiện trường: bảo vệ khu vực, ghi lại trạng thái màn hình/kết nối, cô lập mạng mà không làm hỏng bằng chứng dễ bay hơi |

### Lưu ý khi thu thập bằng chứng
- Sử dụng **Faraday Bag** khi thu giữ thiết bị di động (điện thoại/tablet) để chặn tín hiệu mạng/di động, ngăn kẻ tấn công thực hiện **Remote Wipe** xóa sạch dữ liệu.
- Ghi nhận mọi múi giờ theo chuẩn **UTC** để tránh nhầm lẫn giữa các chi nhánh quốc tế.

> **Lưu ý thi SY0-701:** Khi đề nhắc đến việc chứng minh ai đã cầm giữ, niêm phong và chuyển giao ổ cứng bằng chứng từ lúc thu giữ đến lúc ra tòa → **Chain of Custody**. Khi bộ phận pháp chế yêu cầu dừng lịch xóa log 90 ngày vì sắp có tranh chấp pháp lý → **Legal Hold**.`
    },
    {
      heading: 'Threat Hunting, Threat Intelligence và IOCs / TTPs',
      body: `**Threat Hunting** là quá trình **chủ động** săn tìm các mối đe dọa ẩn nấp đã vượt qua lớp phòng thủ tự động (khác với phản ứng thụ động chờ cảnh báo SIEM).

### Quy trình Threat Hunting
1. **Xây dựng giả thuyết (Hypothesis)**: Dựa trên Threat Intelligence mới (ví dụ: một nhóm tấn công đang nhắm vào ngành tài chính bằng kỹ thuật lợi dụng dịch vụ nền).
2. **Điều tra & Phân tích**: Truy vấn dữ liệu EDR, SIEM, NetFlow, DNS log để tìm bất thường.
3. **Phát hiện & Chuyển hóa**: Nếu tìm thấy xâm nhập → kích hoạt IR; đồng thời chuyển mẫu tìm kiếm thành quy tắc phát hiện tự động mới trong SIEM/EDR.

### Phân biệt IOCs và TTPs & Chia sẻ Thông tin Mối đe dọa
- **IOC (Indicators of Compromise)**: Dấu vết kỹ thuật rời rạc chứng tỏ hệ thống đã bị xâm nhập (IP độc hại, tên miền C2, mã hash tệp malware, khóa registry lạ). Dễ thay đổi nhưng dễ tự động chặn.
- **TTP (Tactics, Techniques, and Procedures)**: Cách thức và hành vi tấn công tổng thể của đối thủ (mô hình hóa ở mức chiến thuật cấp cao như Truy cập ban đầu, Duy trì hiện diện, Di chuyển ngang). Khó thay đổi hơn IOC, giá trị cao hơn cho phòng thủ dài hạn.
- **STIX & TAXII**:
  - **STIX**: Ngôn ngữ định dạng chuẩn (JSON) để mô tả thông tin mối đe dọa (IOCs, TTPs).
  - **TAXII**: Giao thức truyền tải (qua HTTPS) dùng để chia sẻ tự động dữ liệu STIX giữa các tổ chức/ISAC.
- **OSINT & ISAC**: Nguồn tình báo mở (OSINT) và Trung tâm chia sẻ thông tin ngành (FS-ISAC cho tài chính, H-ISAC cho y tế).

> **Lưu ý thi SY0-701:** Phân biệt **STIX** (định dạng ngôn ngữ cấu trúc mô tả mối đe dọa) và **TAXII** (giao thức vận chuyển chia sẻ STIX). **Threat Hunting** luôn mang tính **chủ động (proactive)** bắt đầu từ một **giả thuyết (hypothesis)**.`
    },
  ],
  keyCommands: [
    { cmd: 'dd if=/dev/sdb of=/mnt/evidence/sdb.img bs=4M conv=noerror,sync', desc: 'Tạo ảnh đĩa bit-by-bit phục vụ điều tra số (Digital Forensics)' },
    { cmd: 'sha256sum /mnt/evidence/sdb.img > /mnt/evidence/sdb.sha256', desc: 'Tạo mã băm toàn vẹn cho bằng chứng số để ghi vào Chain of Custody' },
    { cmd: 'volatility -f memdump.raw windows.pslist', desc: 'Phân tích danh sách tiến trình từ tệp Memory Dump (RAM) bằng Volatility' },
    { cmd: 'volatility -f memdump.raw windows.netscan', desc: 'Khôi phục các kết nối mạng đang hoạt động từ ảnh bộ nhớ RAM' },
    { cmd: 'lsof -i -P -n', desc: 'Liệt kê các tệp và kết nối mạng đang mở bởi từng tiến trình (dữ liệu dễ bay hơi)' },
    { cmd: 'arp -a', desc: 'Thu thập bảng ARP Cache hiện tại trong bộ nhớ trước khi cách ly hệ thống' },
    { cmd: 'ip route show', desc: 'Ghi nhận bảng định tuyến hiện hành trên Linux theo Order of Volatility' },
    { cmd: 'last -a', desc: 'Kiểm tra lịch sử đăng nhập gần đây để xác định tài khoản và IP nguồn bất thường' },
    { cmd: 'find / -mtime -2 -type f 2>/dev/null', desc: 'Tìm các tệp mới được tạo hoặc chỉnh sửa trong vòng 48 giờ gần nhất' },
  ],
  quiz: [
    {
      q: 'Đội ngũ SOC vừa xác nhận một máy trạm trong phòng kế toán bị nhiễm Ransomware và đang bắt đầu quét các thư mục chia sẻ SMB trong mạng nội bộ. Bước tiếp theo theo đúng vòng đời Incident Response (PICERL) là gì?',
      options: [
        'Lessons Learned',
        'Containment (cô lập máy trạm khỏi mạng ngay lập tức)',
        'Recovery (khôi phục ngay dữ liệu từ backup lên chính máy đó)',
        'Preparation',
      ],
      answer: 1,
      explain: 'Ngay sau giai đoạn Identification (xác nhận sự cố), bước bắt buộc tiếp theo là Containment (ngăn chặn lây lan sang các máy chủ và thư mục mạng khác).',
    },
    {
      q: 'Theo thứ tự bay hơi dữ liệu (Order of Volatility — RFC 3227), chuyên viên điều tra số cần thu thập loại dữ liệu nào ĐẦU TIÊN trên một máy chủ bị xâm nhập đang hoạt động?',
      options: [
        'Băng từ sao lưu lưu trữ tại kho off-site',
        'Dữ liệu bộ nhớ RAM (Memory Dump) và bảng kết nối mạng đang mở',
        'Nhật ký sự kiện trên máy chủ SIEM từ xa',
        'Ảnh ổ cứng HDD (Disk Image)',
      ],
      answer: 1,
      explain: 'RAM và thông tin kết nối/tiến trình hiện hành có tính bay hơi cao nhất (mất ngay khi tắt máy hoặc bị ghi đè nhanh), nên phải thu thập trước ổ đĩa cứng và backup.',
    },
    {
      q: 'Để đảm bảo ổ cứng thu giữ từ một máy tính bị nghi ngờ đánh cắp bí mật thương mại có đủ giá trị pháp lý trước tòa, điều tra viên phải duy trì tài liệu nào ghi lại mọi cá nhân đã tiếp nhận, niêm phong và chuyển giao thiết bị?',
      options: [
        'Service Level Agreement (SLA)',
        'Chain of Custody',
        'Business Impact Analysis (BIA)',
        'Change Advisory Board (CAB) Log',
      ],
      answer: 1,
      explain: 'Chain of Custody chứng minh tính liên tục, minh bạch và không bị can thiệp trái phép vào bằng chứng trong suốt quá trình từ lúc thu giữ đến khi xét xử.',
    },
    {
      q: 'Bộ phận pháp chế thông báo công ty sắp tham gia một vụ kiện và yêu cầu bộ phận IT lập tức tạm dừng chính sách tự động xóa email và log hệ thống sau 90 ngày đối với một số nhân sự liên quan. Yêu cầu này được gọi là gì?',
      options: [
        'Legal Hold (Litigation Hold)',
        'Data Masking',
        'Tabletop Exercise',
        'Right to be Forgotten',
      ],
      answer: 0,
      explain: 'Legal Hold buộc tổ chức bảo toàn mọi dữ liệu điện tử liên quan đến vụ kiện hoặc điều tra, tạm dừng mọi cơ chế xóa/ghi đè định kỳ.',
    },
    {
      q: 'Hai hành động nào sau đây giúp bảo vệ tính toàn vẹn của bằng chứng số khi điều tra một ổ cứng và một điện thoại di động bị thu giữ? (Chọn 2)',
      options: [
        'Sử dụng phần cứng Write Blocker và tính mã băm SHA-256 khi tạo ảnh đĩa',
        'Đặt điện thoại di động vào túi chắn sóng Faraday Bag để chống Remote Wipe',
        'Khởi động lại máy tính nhiều lần để cập nhật hệ điều hành trước khi sao chép',
        'Chạy công cụ phân tích trực tiếp trên ổ đĩa gốc của nạn nhân',
        'Gửi dữ liệu bằng chứng qua FTP không mã hóa',
      ],
      answer: [0, 1],
      explain: 'Write Blocker + SHA-256 bảo toàn nguyên vẹn ổ đĩa gốc khi sao chép ảnh forensic; Faraday Bag chặn sóng vô tuyến ngăn kẻ tấn công xóa dữ liệu điện thoại từ xa.',
    },
    {
      q: 'Tổ chức muốn kiểm tra mức độ phối hợp giữa đội kỹ thuật SOC, bộ phận Pháp chế và Truyền thông khi xảy ra kịch bản Ransomware mà không gây bất kỳ gián đoạn nào cho hệ thống thật. Hình thức diễn tập nào phù hợp nhất?',
      options: [
        'Full Interruption Failover Test',
        'Tabletop Exercise',
        'Black-box Penetration Test',
        'Vulnerability Scan',
      ],
      answer: 1,
      explain: 'Tabletop Exercise là buổi thảo luận kịch bản sự cố giữa các bộ phận liên quan để rà soát quy trình, vai trò và lỗ hổng phối hợp mà không ảnh hưởng hệ thống sản xuất.',
    },
    {
      q: 'Trong chia sẻ thông tin tình báo mối đe dọa (Threat Intelligence), sự khác biệt giữa STIX và TAXII là gì?',
      options: [
        'STIX là định dạng ngôn ngữ mô tả mối đe dọa; TAXII là giao thức truyền tải dùng để trao đổi dữ liệu STIX',
        'STIX là giao thức mã hóa ổ đĩa; TAXII là hệ thống SIEM',
        'STIX dùng cho mạng có dây; TAXII dùng cho Wi-Fi',
        'Hai thuật ngữ hoàn toàn đồng nghĩa và thay thế lẫn nhau',
      ],
      answer: 0,
      explain: 'STIX (Structured Threat Information Expression) định nghĩa cấu trúc dữ liệu mối đe dọa; TAXII (Trusted Automated Exchange of Intelligence Information) là giao thức truyền tải STIX qua HTTPS.',
    },
    {
      q: 'Giai đoạn nào trong vòng đời ứng cứu sự cố tập trung vào việc thực hiện Root Cause Analysis (phân tích nguyên nhân gốc) và cập nhật Playbook để ngăn sự cố tương tự tái diễn?',
      options: [
        'Containment',
        'Eradication',
        'Recovery',
        'Lessons Learned',
      ],
      answer: 3,
      explain: 'Giai đoạn Lessons Learned (Post-Incident Activity) đánh giá lại toàn bộ quá trình xử lý, xác định nguyên nhân gốc và cải thiện kiểm soát/quy trình.',
    },
    {
      q: 'Đặc điểm cốt lõi phân biệt Threat Hunting với hoạt động giám sát cảnh báo SIEM truyền thống là gì?',
      options: [
        'Threat Hunting chỉ thực hiện sau khi hệ thống đã bị mã hóa hoàn toàn',
        'Threat Hunting mang tính chủ động (proactive), bắt đầu từ giả thuyết để săn tìm mối đe dọa chưa kích hoạt cảnh báo',
        'Threat Hunting thay thế hoàn toàn tường lửa biên',
        'Threat Hunting chỉ sử dụng phần mềm diệt virus chữ ký tĩnh',
      ],
      answer: 1,
      explain: 'Threat Hunting chủ động tìm kiếm dấu vết xâm nhập ẩn dựa trên giả thuyết và Threat Intelligence trước khi cảnh báo tự động kịp phát hiện.',
    },
    {
      q: 'Sau khi loại bỏ hoàn toàn mã độc khỏi máy chủ ứng dụng và vá lỗ hổng bị khai thác (Eradication), nhóm kỹ thuật khôi phục dữ liệu từ bản sao lưu sạch, kiểm thử chức năng và theo dõi sát lưu lượng mạng trong 72 giờ. Hoạt động này thuộc giai đoạn nào?',
      options: [
        'Preparation',
        'Identification',
        'Recovery',
        'Containment',
      ],
      answer: 2,
      explain: 'Recovery đưa hệ thống trở lại trạng thái hoạt động sản xuất bình thường từ nguồn sạch và tăng cường giám sát để đảm bảo không tái nhiễm.',
    },
  ],
};
