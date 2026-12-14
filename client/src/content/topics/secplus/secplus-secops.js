export default {
  id: 'secplus-secops',
  exam: 'SECPLUS',
  domain: 'Security Operations',
  title: 'Vận hành bảo mật & Giám sát',
  summary: 'Giám sát tập trung với SIEM, tự động hóa SOAR, Syslog/NetFlow, quản lý lỗ hổng (CVE, CVSS, SCAP), bảo vệ điểm cuối (EDR, XDR, DLP), OS/Network Hardening và phân tích gói tin tcpdump/Wireshark.',
  order: 7,
  sections: [
    {
      heading: 'SIEM, SOAR, Syslog và NetFlow trong Giám sát SOC',
      body: `Trung tâm điều hành an ninh mạng (**SOC**) dựa vào khả năng thu thập, tương quan hóa (correlation) và tự động phản ứng sự kiện từ toàn bộ hạ tầng.

| Công nghệ | Vai trò chính | Đặc điểm vận hành |
|---|---|---|
| **SIEM** | Thu thập, chuẩn hóa (normalize), lưu trữ và **tương quan log** theo thời gian thực | Tạo cảnh báo (Alert), bảng điều khiển (Dashboard), phân tích hành vi (**UEBA**), hỗ trợ tuân thủ |
| **SOAR** | **Tự động hóa** và điều phối phản ứng sự cố (Orchestration, Automation, Response) | Chạy **Playbook / Runbook** tự động (ví dụ: tự khóa tài khoản, chặn IP trên Firewall, mở ticket) |
| **Syslog** | Giao thức chuẩn gửi log hệ thống/thiết bị mạng về máy chủ tập trung | UDP 514 (mặc định không mã hóa), **TCP 6514 (Syslog over TLS)** để bảo mật |
| **NetFlow / IPFIX** | Thu thập **metadata lưu lượng mạng** (IP nguồn/đích, port, giao thức, dung lượng) | Không lưu nội dung payload (nhẹ hơn PCAP), phát hiện exfiltration và C2 beaconing |
| **SNMPv3** | Giám sát tình trạng thiết bị mạng (CPU, interface, traps) | Bắt buộc dùng **SNMPv3** (\`authPriv\`) để có xác thực và mã hóa thay cho v1/v2c |

### Các mức độ nghiêm trọng của Syslog (Severity Levels 0–7)
- **0 Emergency** → **1 Alert** → **2 Critical** → **3 Error** → **4 Warning** → **5 Notice** → **6 Informational** → **7 Debugging** (số càng nhỏ càng nghiêm trọng).
- **NTP (Network Time Protocol)**: Đồng bộ thời gian chính xác giữa mọi máy chủ và thiết bị mạng là **bắt buộc** để SIEM tương quan chuỗi sự kiện (timeline) chính xác.

\`\`\`bash
# Ví dụ cấu hình gửi Syslog và bật đồng bộ NTP trên Cisco IOS
ntp server 10.0.0.10
service timestamps log datetime msec localtime show-timezone
logging host 10.0.0.50 transport tcp port 6514
logging trap informational
\`\`\`

> **Lưu ý thi SY0-701:** Nếu đề hỏi giải pháp tự động thực thi **Playbook** (cô lập máy trạm + chặn IP trên Firewall khi SIEM báo động) → **SOAR**. Nếu cần kiểm tra lưu lượng mạng diện rộng ở mức metadata mà không tốn dung lượng lưu payload → **NetFlow**.`
    },
    {
      heading: 'Quản lý Lỗ hổng (Vulnerability Management): CVE, CVSS và SCAP',
      body: `**Vulnerability Management** là quy trình liên tục: **Identification (Discovery/Scan) → Analysis & Prioritization → Remediation/Mitigation → Validation (Rescan) → Reporting**.

### Chuẩn định danh & Đánh giá mức độ nghiêm trọng
- **CVE (Common Vulnerabilities and Exposures)**: Mã định danh duy nhất cho từng lỗ hổng bảo mật công khai (ví dụ: \`CVE-2024-3094\`).
- **CVSS (Common Vulnerability Scoring System)**: Thang điểm từ **0.0 đến 10.0** đánh giá mức độ nghiêm trọng kỹ thuật:
  - **Low**: 0.1–3.9 | **Medium**: 4.0–6.9 | **High**: 7.0–8.9 | **Critical**: 9.0–10.0.
  - Gồm 3 nhóm chỉ số: **Base** (đặc tính cố hữu như độ phức tạp khai thác, yêu cầu quyền, tác động CIA), **Temporal** (thay đổi theo thời gian như có exploit/patch), **Environmental** (ngữ cảnh riêng của tổ chức).
- **SCAP (Security Content Automation Protocol)**: Bộ tiêu chuẩn của NIST giúp tự động hóa kiểm tra lỗ hổng và tuân thủ cấu hình (gồm CVE, CVSS, CPE, OVAL, XCCDF).

### Credentialed vs Non-Credentialed Scan
| Loại quét | Cách thực hiện | Ưu / Nhược điểm |
|---|---|---|
| **Credentialed (Authenticated)** | Scanner đăng nhập vào máy đích bằng tài khoản có quyền đọc | Chính xác cao, thấy rõ bản vá thiếu, cấu hình OS, ít *False Positive* |
| **Non-Credentialed** | Quét từ bên ngoài không có tài khoản | Mô phỏng góc nhìn kẻ tấn công bên ngoài, nhưng dễ bỏ sót lỗ hổng cục bộ (*False Negative*) |

- **Ưu tiên khắc phục (Prioritization)**: Không chỉ dựa vào điểm CVSS mà phải kết hợp **Asset Criticality** (máy chủ internet-facing vs nội bộ), **Exposure**, và thông tin khai thác thực tế (như danh mục **CISA KEV**).

> **Lưu ý thi SY0-701:** Để giảm thiểu **False Positives** và kiểm tra chính xác các bản vá OS bị thiếu trên máy chủ nội bộ, hãy dùng **Credentialed Vulnerability Scan**. Luôn **Rescan** sau khi vá để xác nhận khắc phục thành công.`
    },
    {
      heading: 'Bảo vệ Điểm cuối (EDR, XDR, DLP) và OS/Network Hardening',
      body: `### Giải pháp bảo vệ điểm cuối & dữ liệu hiện đại
| Giải pháp | Chức năng cốt lõi |
|---|---|
| **EDR (Endpoint Detection and Response)** | Giám sát hành vi tiến trình, bộ nhớ, registry trên endpoint; phát hiện Fileless/Zero-Day; hỗ trợ cách ly máy từ xa |
| **XDR (Extended Detection and Response)** | Mở rộng EDR kết hợp dữ liệu từ **Endpoint + Network + Email + Cloud + Identity** để phát hiện tấn công đa giai đoạn |
| **DLP (Data Loss Prevention)** | Phát hiện và ngăn chặn rò rỉ dữ liệu nhạy cảm (PII, thẻ tín dụng, mã nguồn) ở cấp **Endpoint** (chặn copy USB), **Network** (chặn gửi email/upload), và **Cloud/Storage** |
| **FIM (File Integrity Monitoring)** | Theo dõi mã băm của tệp hệ thống/cấu hình trọng yếu và cảnh báo khi có sửa đổi trái phép |
| **MDM / UEM** | Quản lý thiết bị di động (BYOD/COPE/CYOD): ép mã hóa, **Remote Wipe**, **Containerization** (tách dữ liệu công ty và cá nhân), Geofencing |

### Quy trình OS & Network Hardening (CIS Benchmarks)
1. **Giảm bề mặt tấn công**: Gỡ bỏ phần mềm/dịch vụ không cần thiết, đóng cổng mở thừa, tắt giao thức không an toàn (Telnet, FTP, HTTP, SMBv1, SNMPv1/v2c).
2. **Bảo vệ khởi động & Ứng dụng**: Bật **UEFI Secure Boot**, **Application Allowlisting** (chỉ cho chạy phần mềm được duyệt), **Host-based Firewall**.
3. **Baseline & Configuration Management**: Áp dụng chuẩn cấu hình (**CIS Benchmark**, **DISA STIG**) qua GPO hoặc Ansible/Puppet để duy trì trạng thái chuẩn.

> **Lưu ý thi SY0-701:** Nếu công ty muốn ngăn nhân viên sao chép danh sách khách hàng ra USB hoặc gửi qua email cá nhân → **DLP**. Nếu muốn cho phép nhân viên dùng điện thoại cá nhân (BYOD) nhưng xóa được riêng dữ liệu công ty khi họ nghỉ việc → **MDM với Containerization + Selective/Remote Wipe**.`
    },
    {
      heading: 'Phân tích Lưu lượng Mạng với tcpdump và Wireshark',
      body: `Kỹ năng đọc và lọc gói tin (**Packet Capture - PCAP**) giúp chuyên viên SOC điều tra tấn công, xác nhận cảnh báo IDS và phát hiện giao tiếp C2 hoặc rò rỉ dữ liệu.

### Quy trình bắt và lọc gói tin cơ bản
- **Capture Filter (BPF - dùng trong \`tcpdump\`)**: Lọc ngay khi đang bắt gói để giảm dung lượng tệp \`.pcap\`.
- **Display Filter (Wireshark)**: Lọc hiển thị trên tệp \`.pcap\` đã thu thập mà không xóa dữ liệu gốc.

\`\`\`bash
# Bắt gói tin trên eth0 tới cổng 443 hoặc 53 và lưu ra tệp PCAP
tcpdump -i eth0 -nn -w capture.pcap 'port 443 or port 53'

# Đọc tệp PCAP lọc lưu lượng từ một IP nghi ngờ
tcpdump -nn -r capture.pcap 'host 192.168.10.45 and tcp'
\`\`\`

### Một số Display Filter Wireshark phổ biến trong SOC
| Display Filter | Mục đích điều tra |
|---|---|
| \`ip.addr == 10.10.1.50 && tcp.port == 445\` | Xem lưu lượng SMB liên quan đến máy chủ nội bộ (nghi ngờ lateral movement) |
| \`http.request.method == "POST"\` | Kiểm tra các yêu cầu gửi dữ liệu HTTP (phát hiện upload/exfiltration) |
| \`dns.qry.name contains "suspicious"\` | Săn tìm truy vấn DNS tunneling hoặc tên miền C2 |
| \`tcp.flags.syn == 1 && tcp.flags.ack == 0\` | Phát hiện quét cổng (SYN Scan) hoặc SYN Flood |
| \`tls.handshake.type == 1\` | Xem gói ClientHello (kiểm tra SNI và phiên bản TLS đang dùng) |

> **Lưu ý thi SY0-701:** Khi thấy lưu lượng lặp đi lặp lại theo chu kỳ đều đặn (ví dụ mỗi 60 giây) từ một máy trạm nội bộ ra cùng một IP lạ ngoài Internet → dấu hiệu **C2 Beaconing**; hãy kết hợp phân tích PCAP và kiểm tra tiến trình trên EDR.`
    },
  ],
  keyCommands: [
    { cmd: 'tcpdump -i eth0 -nn -w incident.pcap', desc: 'Bắt toàn bộ gói tin trên giao diện eth0 không phân giải DNS/port và lưu ra tệp PCAP' },
    { cmd: 'tcpdump -nn -r incident.pcap "tcp[tcpflags] & tcp-syn != 0"', desc: 'Lọc các gói TCP SYN từ tệp PCAP để kiểm tra dấu hiệu quét cổng hoặc SYN Flood' },
    { cmd: 'tshark -r incident.pcap -Y "dns.qry.name" -T fields -e dns.qry.name', desc: 'Trích xuất nhanh toàn bộ tên miền được truy vấn DNS từ tệp PCAP bằng TShark' },
    { cmd: 'nmap -sS -sV -O 10.0.10.0/24', desc: 'Quét cổng SYN, nhận diện phiên bản dịch vụ và hệ điều hành trên mạng nội bộ' },
    { cmd: 'logging host 10.0.0.50 transport tcp port 6514', desc: 'Cấu hình gửi Syslog mã hóa TLS từ thiết bị Cisco IOS về SIEM' },
    { cmd: 'systemctl disable --now telnet.socket', desc: 'Tắt và vô hiệu hóa dịch vụ không an toàn trong quá trình Linux Hardening' },
    { cmd: 'journalctl -u sshd --since "1 hour ago"', desc: 'Kiểm tra log đăng nhập SSH gần nhất trên Linux để phát hiện brute-force' },
    { cmd: 'wevtutil qe Security /c:20 /rd:true /f:text', desc: 'Truy vấn nhanh 20 sự kiện bảo mật mới nhất trong Windows Security Event Log' },
    { cmd: 'snmpwalk -v3 -l authPriv -u secmon -a SHA -A AuthPass -x AES -X PrivPass 10.0.0.1', desc: 'Truy vấn giám sát SNMPv3 có xác thực và mã hóa đầy đủ' },
  ],
  quiz: [
    {
      q: 'Một chuyên viên SOC nhận thấy nhóm phải lặp đi lặp lại thủ công các bước: tra cứu uy tín IP độc hại, khóa tài khoản người dùng trên Active Directory và thêm quy tắc chặn IP trên Firewall mỗi khi có cảnh báo từ SIEM. Giải pháp nào giúp tự động hóa chuỗi thao tác này qua Playbook?',
      options: [
        'NetFlow',
        'SOAR',
        'FIM',
        'Syslog',
      ],
      answer: 1,
      explain: 'SOAR (Security Orchestration, Automation, and Response) tích hợp với SIEM, Firewall và IAM để tự động chạy Playbook/Runbook xử lý sự cố.',
    },
    {
      q: 'Quản trị viên hệ thống muốn chạy quét lỗ hổng trên 200 máy chủ nội bộ với độ chính xác cao nhất, phát hiện được các bản vá hệ điều hành còn thiếu và hạn chế tối đa False Positives. Phương pháp quét nào nên được sử dụng?',
      options: [
        'Non-credentialed external scan',
        'Credentialed (Authenticated) vulnerability scan',
        'Passive DNS monitoring',
        'Ping sweep',
      ],
      answer: 1,
      explain: 'Credentialed scan sử dụng tài khoản hợp lệ để kiểm tra trực tiếp phiên bản gói phần mềm, registry và bản vá trên hệ thống đích, cho kết quả chính xác nhất và ít False Positive.',
    },
    {
      q: 'Đội ngũ an ninh mạng muốn phát hiện sớm hành vi sao chép dữ liệu khách hàng (số CMND/CCCD và số thẻ tín dụng) ra ổ USB hoặc đính kèm gửi qua webmail cá nhân. Công nghệ nào đáp ứng trực tiếp yêu cầu này?',
      options: [
        'DLP (Data Loss Prevention)',
        'Load Balancer',
        'SCAP',
        'SNMPv3',
      ],
      answer: 0,
      explain: 'DLP kiểm tra nội dung/mẫu dữ liệu nhạy cảm (PII, PCI) trên endpoint và mạng để cảnh báo hoặc chặn hành vi rò rỉ dữ liệu.',
    },
    {
      q: 'Tại sao việc đồng bộ hóa thời gian bằng NTP trên toàn bộ máy chủ, tường lửa và máy trạm lại mang tính sống còn đối với hệ thống SIEM?',
      options: [
        'Để mã hóa toàn bộ log gửi qua giao thức Syslog',
        'Để đảm bảo SIEM có thể tương quan (correlate) chính xác thứ tự thời gian của các sự kiện từ nhiều nguồn khác nhau',
        'Để tự động vá các lỗ hổng có điểm CVSS trên 9.0',
        'Để giảm băng thông tiêu thụ của NetFlow',
      ],
      answer: 1,
      explain: 'Nếu đồng hồ giữa các thiết bị lệch nhau, SIEM không thể tái tạo chính xác dòng thời gian tấn công và các quy tắc tương quan sự kiện sẽ bị sai lệch.',
    },
    {
      q: 'Trong mô hình BYOD, doanh nghiệp muốn nhân viên dùng điện thoại cá nhân truy cập email công ty nhưng khi nhân viên nghỉ việc, bộ phận IT chỉ xóa dữ liệu công ty mà không làm mất ảnh hay dữ liệu cá nhân của họ. Hai tính năng MDM nào thực hiện việc này? (Chọn 2)',
      options: [
        'Containerization (App/Data Segmentation)',
        'Selective Remote Wipe',
        'Full Disk Format',
        'Port Security',
        'SYN Cookies',
      ],
      answer: [0, 1],
      explain: 'Containerization tách biệt vùng dữ liệu công việc với dữ liệu cá nhân trên thiết bị BYOD, cho phép IT thực hiện Selective Remote Wipe xóa riêng vùng dữ liệu doanh nghiệp.',
    },
    {
      q: 'Hai giao thức hoặc công cụ nào sau đây được dùng để thu thập thông tin giám sát lưu lượng ở mức metadata (ai nói chuyện với ai, cổng nào, bao nhiêu byte) và gửi log hệ thống có mã hóa? (Chọn 2)',
      options: [
        'NetFlow / IPFIX',
        'Syslog over TLS (TCP 6514)',
        'Telnet (TCP 23)',
        'SNMPv1',
        'FTP (TCP 21)',
      ],
      answer: [0, 1],
      explain: 'NetFlow/IPFIX thu thập metadata dòng lưu lượng mạng, còn Syslog over TLS (TCP 6514) gửi log tập trung có mã hóa.',
    },
    {
      q: 'Bộ chuẩn nào của NIST kết hợp CVE, CVSS, CPE và OVAL để tự động hóa việc đánh giá lỗ hổng và kiểm tra tuân thủ cấu hình bảo mật?',
      options: [
        'SCAP (Security Content Automation Protocol)',
        'SAML',
        'OCSP',
        'RADIUS',
      ],
      answer: 0,
      explain: 'SCAP là bộ tiêu chuẩn mở của NIST cho phép tự động hóa quản lý lỗ hổng, đo lường và kiểm tra tuân thủ cấu hình bảo mật.',
    },
    {
      q: 'Khi đánh giá hai lỗ hổng cùng có điểm CVSS Base là 8.8: Lỗ hổng A nằm trên máy chủ web công khai Internet và đã có mã khai thác hoạt động ngoài thực tế; Lỗ hổng B nằm trên máy chủ thử nghiệm nội bộ đã cô lập. Yếu tố nào giúp quyết định vá Lỗ hổng A trước?',
      options: [
        'Chỉ dựa vào thứ tự bảng chữ cái của mã CVE',
        'Mức độ phơi nhiễm (Exposure), tầm quan trọng tài sản (Asset Criticality) và bối cảnh mối đe dọa thực tế',
        'Độ dài của tên bản vá',
        'Số lượng cổng UDP đang đóng trên máy chủ',
      ],
      answer: 1,
      explain: 'Prioritization trong Vulnerability Management kết hợp CVSS với ngữ cảnh môi trường (internet-facing, asset criticality) và mức độ khai thác thực tế (threat intel/KEV).',
    },
    {
      q: 'Chuyên viên điều tra mở một tệp PCAP trong Wireshark và muốn lọc ra tất cả các gói TCP chỉ bật cờ SYN (không có ACK) nhằm xác định nguồn quét cổng. Bộ lọc hiển thị nào chính xác?',
      options: [
        'tcp.flags.syn == 1 && tcp.flags.ack == 0',
        'ip.proto == icmp',
        'http.response.code == 200',
        'dns.flags.response == 1',
      ],
      answer: 0,
      explain: 'Gói khởi tạo kết nối TCP (hoặc SYN Scan/SYN Flood) có cờ SYN=1 và ACK=0.',
    },
    {
      q: 'Giải pháp nào mở rộng khả năng của EDR bằng cách tích hợp và phân tích tương quan dữ liệu đo từ xa (telemetry) trên cả Endpoint, Mạng, Email, Danh tính và Cloud?',
      options: [
        'XDR (Extended Detection and Response)',
        'HIDS',
        'WAF',
        'VPN Concentrator',
      ],
      answer: 0,
      explain: 'XDR hợp nhất dữ liệu và khả năng phản ứng từ nhiều lớp bảo mật (Endpoint, Network, Email, Cloud, Identity) vào một nền tảng thống nhất.',
    },
  ],
};
