export default {
  id: 'secplus-threats',
  exam: 'SECPLUS',
  domain: 'Threats, Vulnerabilities, and Mitigations',
  title: 'Mối đe dọa, Tác nhân tấn công & Social Engineering',
  summary: 'Phân loại Threat Actors (Nation-State, APT, Hacktivist, Insider), các chiến dịch Social Engineering (Phishing, Vishing, Smishing, BEC, Watering Hole) và mã độc hiện đại (Ransomware, Rootkit, Fileless, Supply Chain).',
  order: 3,
  sections: [
    {
      heading: 'Phân loại Threat Actors và Động cơ tấn công',
      body: `Hiểu rõ năng lực, nguồn lực và động cơ của **Threat Actor** giúp tổ chức xây dựng mô hình phòng thủ và Threat Intelligence phù hợp.

| Threat Actor | Nguồn lực & Trình độ | Động cơ điển hình | Đặc điểm nổi bật |
|---|---|---|---|
| **Nation-State / APT** | Rất cao, được chính phủ tài trợ | Gián điệp, phá hoại hạ tầng trọng yếu, lợi thế địa chính trị | Kiên trì bám trụ lâu dài (*Advanced Persistent Threat*), dùng Zero-Day |
| **Organized Crime** | Cao, vận hành như doanh nghiệp | **Tài chính** (Ransomware-as-a-Service, đánh cắp thẻ/dữ liệu) | Tấn công diện rộng hoặc nhắm mục tiêu có khả năng trả tiền chuộc |
| **Insider Threat** | Có sẵn quyền truy cập hợp pháp | Bất mãn, trả thù, lợi ích tài chính, hoặc **vô ý** (negligence) | Rất khó phát hiện vì vượt qua tường lửa biên |
| **Hacktivist** | Trung bình | Chính trị, xã hội, tư tưởng | Defacement website, DDoS, rò rỉ tài liệu (doxing) |
| **Unskilled Attacker (Script Kiddie)** | Thấp | Tò mò, thể hiện bản thân | Tải công cụ có sẵn trên mạng, không tự viết exploit |
| **Shadow IT** | Nhân viên nội bộ | Tiện lợi, né quy trình IT chậm | Tự dùng SaaS/Cloud cá nhân không qua phê duyệt → rò rỉ dữ liệu |

> **Lưu ý thi SY0-701:** Nếu đề mô tả kẻ tấn công âm thầm ẩn nấp nhiều tháng trong mạng để thu thập bí mật quốc phòng/công nghiệp bằng lỗ hổng chưa từng được công bố → **Nation-State / APT**. Nếu nhân viên tự đăng ký dịch vụ lưu trữ đám mây ngoài luồng để làm việc nhanh hơn → **Shadow IT** (thuộc nhóm nguy cơ nội bộ).`
    },
    {
      heading: 'Kỹ thuật Social Engineering & Tác nhân tâm lý',
      body: `**Social Engineering** khai thác điểm yếu con người thay vì lỗ hổng kỹ thuật. Kẻ tấn công thường tận dụng các nguyên lý tâm lý: **Authority** (mạo danh sếp/cơ quan), **Intimidation** (đe dọa), **Urgency** (tạo áp lực gấp), **Scarcity** (khan hiếm), **Familiarity/Liking**, và **Consensus/Social Proof**.

| Kỹ thuật | Mô tả | Cách phòng tránh |
|---|---|---|
| **Phishing** | Email giả mạo gửi hàng loạt đánh cắp thông tin đăng nhập | Email filtering, SPF/DKIM/DMARC, Security Awareness Training |
| **Spear Phishing** | Phishing nhắm vào một cá nhân/nhóm cụ thể sau khi thu thập OSINT | Đào tạo nhận diện có mục tiêu, kiểm tra chéo ngoài luồng |
| **Whaling** | Spear Phishing nhắm vào lãnh đạo cấp cao (CEO, CFO) | Quy trình phê duyệt kép cho giao dịch lớn |
| **Vishing / Smishing** | Lừa đảo qua cuộc gọi thoại (Voice) / tin nhắn SMS | Không đọc mã OTP qua điện thoại, xác minh lại số tổng đài chính thức |
| **BEC (Business Email Compromise)** | Chiếm hoặc giả mạo email lãnh đạo/đối tác yêu cầu chuyển khoản gấp | Xác nhận out-of-band (gọi điện trực tiếp), DMARC \`p=reject\` |
| **Pretexting** | Dựng kịch bản giả mạo (ví dụ: nhân viên IT hỗ trợ) để khai thác thông tin | Quy trình xác minh danh tính trước khi cung cấp hỗ trợ |
| **Watering Hole** | Tấn công và cài mã độc vào website mà nhóm nạn nhân mục tiêu hay truy cập | Cập nhật trình duyệt, EDR, Web Content Filtering, DNS Filtering |
| **Typosquatting / Brand Impersonation** | Đăng ký tên miền gần giống (ví dụ \`micr0soft.com\`) | Giám sát tên miền, dùng password manager tự khớp URL |

\`\`\`text
# Ví dụ bản ghi DNS chống giả mạo email (SPF + DMARC)
v=spf1 include:_spf.google.com -all
v=DMARC1; p=reject; rua=mailto:dmarc-reports@company.com; pct=100
\`\`\`

> **Lưu ý thi SY0-701:** Chú ý phân biệt **Watering Hole** (nhiễm độc trang web cộng đồng/ngành nghề mà mục tiêu thường ghé thăm) với **Phishing** (chủ động gửi email). Với **BEC** yêu cầu chuyển khoản khẩn cấp từ "CFO", biện pháp tốt nhất là xác minh qua kênh khác (*out-of-band verification*).`
    },
    {
      heading: 'Các loại Malware phổ biến và Cơ chế hoạt động',
      body: `| Loại Malware | Cơ chế lây lan & Hoạt động | Dấu hiệu / Hệ quả |
|---|---|---|
| **Ransomware** | Mã hóa dữ liệu (và thường **exfiltrate** trước để tống tiền kép — *Double Extortion*) | Đổi đuôi file, hiện thông báo đòi tiền chuộc (crypto) |
| **Trojan (RAT)** | Ngụy trang thành phần mềm hợp pháp; **Remote Access Trojan** mở cửa hậu điều khiển từ xa | Kết nối C2 (Command & Control) bất thường |
| **Worm** | Tự nhân bản và lây lan qua mạng **không cần tương tác người dùng** | Bão lưu lượng mạng, lây lan nhanh hàng loạt máy |
| **Rootkit** | Can thiệp tầng **Kernel / Bootloader / Firmware** để ẩn tiến trình, file, cổng mạng | Rất khó diệt bằng AV thường; thường phải **reimage** hoàn toàn OS |
| **Fileless Malware** | Chạy trực tiếp trong **RAM**, lạm dụng công cụ hợp pháp có sẵn (*Living off the Land - LotL*: PowerShell, WMI, certutil) | Không để lại file thực thi trên ổ đĩa → qua mặt AV truyền thống dựa trên chữ ký |
| **Logic Bomb** | Mã độc ẩn sẵn trong hệ thống, chỉ kích hoạt khi thỏa điều kiện (ngày giờ, hoặc khi tên nhân viên bị xóa khỏi HR) | Thường do Insider cài đặt |
| **Spyware / Keylogger** | Âm thầm ghi lại thao tác bàn phím, chụp màn hình, thu thập mật khẩu | Lộ thông tin đăng nhập, tài khoản ngân hàng |
| **Bloatware / Adware / PUP** | Phần mềm không mong muốn gây chậm máy, hiện quảng cáo, thu thập telemetry | Giảm hiệu năng, mở rộng bề mặt tấn công |

\`\`\`powershell
# Ví dụ chuỗi lệnh PowerShell khả nghi thường thấy trong Fileless Malware
powershell.exe -NoP -NonI -W Hidden -Enc JABjAGwAaQBlAG4AdAAgAD0AIABOAGUAdwAtAE8AYgBqAGUAYwB0AA==
\`\`\`

> **Lưu ý thi SY0-701:** Khi phát hiện **Rootkit**, bước xử lý triệt để nhất là cô lập và **cài lại hệ điều hành từ image sạch (reimage/rebuild)**. Khi thấy mã độc chạy trong bộ nhớ dùng PowerShell/WMI không ghi file xuống đĩa → **Fileless Malware** (cần **EDR** phân tích hành vi để phát hiện).`
    },
    {
      heading: 'Supply Chain Attacks và Threat Vectors hiện đại',
      body: `**Supply Chain Attack** (tấn công chuỗi cung ứng) xảy ra khi kẻ tấn công không đánh trực diện vào mục tiêu, mà xâm nhập vào **nhà cung cấp phần mềm, thư viện mã nguồn mở, MSP (Managed Service Provider) hoặc nhà sản xuất phần cứng** để phát tán mã độc qua bản cập nhật hợp pháp (điển hình như vụ SolarWinds).

### Các vector tấn công (Attack Vectors) cần nắm
- **Message-Based**: Email, SMS, Instant Messaging (Slack/Teams phishing).
- **Image-Based**: Ẩn mã độc hoặc liên kết trong ảnh/QR code (**Quishing** — QR Phishing).
- **Removable Media**: USB bỏ quên tại bãi đỗ xe (*Baiting*) chứa BadUSB hoặc file độc hại.
- **Unsecured Networks**: Wi-Fi công cộng, Evil Twin AP, Bluetooth (Bluejacking/Bluesnarfing).
- **Unsupported / End-of-Life (EOL) Systems**: Hệ điều hành hoặc phần mềm không còn nhận bản vá bảo mật.
- **Default Credentials**: Thiết bị IoT, camera, router giữ nguyên mật khẩu mặc định \`admin/admin\`.

### Các biện pháp giảm thiểu chuỗi cung ứng
- Yêu cầu **SBOM (Software Bill of Materials)** từ nhà cung cấp để biết rõ các thư viện bên thứ ba đang sử dụng.
- Kiểm tra chữ ký số (Code Signing) và mã băm SHA-256 trước khi triển khai bản cập nhật.
- Đánh giá bảo mật bên thứ ba (Vendor Risk Assessment, SOC 2 Type II report) và nguyên tắc Least Privilege cho tài khoản của nhà cung cấp.

> **Lưu ý thi SY0-701:** Nếu kẻ tấn công chèn mã độc vào bản cập nhật phần mềm chính thức từ nhà cung cấp để lây nhiễm hàng nghìn khách hàng → **Supply Chain Attack**. Nếu kẻ tấn công để lại các USB có nhãn "Bảng lương 2026" ở sảnh công ty → **USB Drop / Baiting**.`
    },
  ],
  keyCommands: [
    { cmd: 'dig TXT company.com', desc: 'Kiểm tra bản ghi SPF trên DNS để xác minh cơ chế chống giả mạo email' },
    { cmd: 'dig TXT _dmarc.company.com', desc: 'Kiểm tra chính sách DMARC (none/quarantine/reject) của tên miền' },
    { cmd: 'Get-Process | Select-Object Name, Id, Path', desc: 'Liệt kê tiến trình đang chạy trên Windows để săn tìm tiến trình bất thường' },
    { cmd: 'Get-WinEvent -LogName "Microsoft-Windows-PowerShell/Operational" -MaxEvents 20', desc: 'Kiểm tra log PowerShell Script Block phát hiện Fileless Malware' },
    { cmd: 'netstat -ano', desc: 'Xem các kết nối mạng và PID trên Windows để phát hiện kết nối tới máy chủ C2' },
    { cmd: 'ss -tunap', desc: 'Kiểm tra các socket mạng đang mở và tiến trình tương ứng trên Linux' },
    { cmd: 'chkrootkit', desc: 'Quét phát hiện dấu hiệu Rootkit trên hệ thống Linux' },
    { cmd: 'rkhunter --check', desc: 'Công cụ Rootkit Hunter kiểm tra binary hệ thống, backdoor và lỗ hổng cục bộ' },
    { cmd: 'strings suspicious.bin | grep -i "http"', desc: 'Trích xuất chuỗi văn bản tĩnh (URL/IP C2) từ tệp nghi ngờ mã độc' },
  ],
  quiz: [
    {
      q: 'Một nhóm tin tặc có nguồn lực tài chính lớn đã âm thầm xâm nhập mạng của một công ty hàng không suốt 9 tháng, sử dụng hai lỗ hổng Zero-Day để đánh cắp bản thiết kế động cơ mà không gây gián đoạn hệ thống. Nhóm này thuộc loại Threat Actor nào?',
      options: [
        'Hacktivist',
        'Nation-State / APT',
        'Script Kiddie',
        'Shadow IT',
      ],
      answer: 1,
      explain: 'Nation-State / APT có nguồn lực lớn, dùng Zero-Day và kiên trì ẩn nấp lâu dài (persistence) cho mục đích gián điệp công nghiệp hoặc địa chính trị.',
    },
    {
      q: 'Kẻ tấn công phát hiện các kỹ sư năng lượng tại công ty mục tiêu thường xuyên truy cập một diễn đàn chuyên ngành. Chúng xâm nhập diễn đàn đó và chèn mã khai thác trình duyệt nhằm lây nhiễm mã độc cho các kỹ sư khi họ ghé thăm. Đây là kỹ thuật tấn công nào?',
      options: [
        'Whaling',
        'Watering Hole',
        'Pretexting',
        'Typosquatting',
      ],
      answer: 1,
      explain: 'Watering Hole là kỹ thuật nhiễm độc một trang web mà nhóm đối tượng mục tiêu thường xuyên truy cập.',
    },
    {
      q: 'Nhân viên kế toán nhận được email có địa chỉ hiển thị là Giám đốc Tài chính (CFO) yêu cầu chuyển khoản gấp 150.000 USD cho một đối tác mới trong vòng 30 phút và nhấn mạnh "tuyệt đối bảo mật, không trao đổi với ai khác". Hai yếu tố nào đúng với tình huống này? (Chọn 2)',
      options: [
        'Business Email Compromise (BEC)',
        'Watering Hole Attack',
        'Khai thác tâm lý Authority và Urgency',
        'Fileless Malware',
        'Supply Chain Attack',
      ],
      answer: [0, 2],
      explain: 'Đây là kịch bản BEC điển hình, lợi dụng quyền lực (Authority - giả danh CFO) và sự khẩn cấp (Urgency - trong vòng 30 phút) để khiến nạn nhân bỏ qua quy trình kiểm tra.',
    },
    {
      q: 'Phần mềm diệt virus dựa trên chữ ký (Signature-based AV) không phát hiện tệp độc hại nào trên ổ đĩa, nhưng hệ thống EDR ghi nhận tiến trình `powershell.exe` thực thi mã hóa Base64 trực tiếp trong RAM và mở kết nối tới IP lạ. Đây là loại mã độc gì?',
      options: [
        'Boot Sector Virus',
        'Fileless Malware',
        'Logic Bomb',
        'Adware',
      ],
      answer: 1,
      explain: 'Fileless Malware hoạt động hoàn toàn trong bộ nhớ (RAM) và lạm dụng công cụ hợp pháp có sẵn như PowerShell/WMI (Living off the Land), né tránh AV truyền thống.',
    },
    {
      q: 'Sau khi điều tra một máy chủ Linux có dấu hiệu bị ẩn tiến trình và ẩn kết nối mạng khỏi lệnh `ps` và `netstat`, nhóm ứng cứu sự cố xác nhận máy chủ bị nhiễm Kernel-level Rootkit. Hành động khắc phục triệt để nhất là gì?',
      options: [
        'Chạy quét Antivirus toàn bộ ổ đĩa và khởi động lại',
        'Xóa tệp cấu hình nghi ngờ và đổi mật khẩu root',
        'Cô lập máy chủ, sao lưu bằng chứng điều tra và cài lại OS từ image sạch (Reimage)',
        'Chỉ cần cập nhật kernel lên phiên bản mới nhất',
      ],
      answer: 2,
      explain: 'Kernel Rootkit can thiệp sâu vào nhân hệ điều hành nên không thể tin cậy kết quả từ chính OS đó; cách khắc phục triệt để duy nhất là reimage/rebuild từ nguồn sạch.',
    },
    {
      q: 'Một lập trình viên bất mãn đã chèn một đoạn mã ẩn vào hệ thống tính lương, quy định rằng nếu mã nhân viên của anh ta không còn tồn tại trong cơ sở dữ liệu nhân sự sau 30 ngày, toàn bộ dữ liệu bảng lương sẽ bị xóa sạch. Đây là ví dụ của:',
      options: [
        'Worm',
        'Logic Bomb',
        'Ransomware',
        'Trojan',
      ],
      answer: 1,
      explain: 'Logic Bomb là đoạn mã độc nằm im và chỉ kích hoạt khi một điều kiện cụ thể xảy ra (thời gian hoặc sự kiện như nhân viên bị sa thải).',
    },
    {
      q: 'Hàng trăm doanh nghiệp đồng loạt bị xâm nhập sau khi cài đặt bản cập nhật chính thức có chữ ký hợp lệ của một phần mềm giám sát mạng phổ biến. Loại tấn công này được gọi là gì?',
      options: [
        'Supply Chain Attack',
        'Zero-Day Buffer Overflow',
        'Smishing',
        'Privilege Escalation',
      ],
      answer: 0,
      explain: 'Tấn công vào nhà cung cấp phần mềm để cài mã độc vào bản cập nhật chính thức phát tán cho khách hàng là Supply Chain Attack.',
    },
    {
      q: 'Kẻ tấn công gửi tin nhắn SMS giả danh ngân hàng thông báo tài khoản sắp bị khóa và yêu cầu nhấp vào đường link để xác minh thông tin. Kỹ thuật này được gọi là gì?',
      options: [
        'Vishing',
        'Smishing',
        'Pretexting',
        'Tailgating',
      ],
      answer: 1,
      explain: 'Smishing = SMS Phishing (lừa đảo qua tin nhắn văn bản). Vishing là qua cuộc gọi thoại (Voice Phishing).',
    },
    {
      q: 'Bộ ba bản ghi DNS nào được triển khai kết hợp để chống giả mạo tên miền người gửi email (Email Spoofing) trong các chiến dịch Phishing/BEC?',
      options: [
        'DNSSEC, BGP, RPKI',
        'SPF, DKIM, DMARC',
        'LDAP, SAML, OAuth',
        'PTR, CNAME, SRV',
      ],
      answer: 1,
      explain: 'SPF xác định máy chủ được phép gửi mail, DKIM ký số email, và DMARC quy định cách xử lý (none/quarantine/reject) khi SPF/DKIM thất bại.',
    },
    {
      q: 'Một nhân viên marketing tự ý tải danh sách khách hàng của công ty lên một công cụ AI miễn phí trên mạng chưa được bộ phận IT phê duyệt để tạo báo cáo nhanh hơn. Rủi ro này thuộc khái niệm nào?',
      options: [
        'Hacktivism',
        'Shadow IT',
        'Watering Hole',
        'Baiting',
      ],
      answer: 1,
      explain: 'Shadow IT là việc nhân viên sử dụng phần mềm, dịch vụ đám mây hoặc phần cứng không được bộ phận IT/Security phê duyệt, gây mất kiểm soát và rò rỉ dữ liệu.',
    },
  ],
};
