export default {
  id: 'secplus-governance',
  exam: 'SECPLUS',
  domain: 'Security Program Management and Oversight',
  title: 'Quản trị rủi ro, Tuân thủ & GRC',
  summary: 'Hệ thống tài liệu quản trị (Policies, Standards, Procedures, Guidelines), quản trị rủi ro định lượng (ALE = SLE * ARO) vs định tính, phản ứng rủi ro, tuân thủ (GDPR, HIPAA, PCI-DSS, ISO 27001, NIST CSF), kiểm toán và quản trị rủi ro bên thứ ba.',
  order: 10,
  sections: [
    {
      heading: 'Phân cấp Tài liệu Quản trị: Policies, Standards, Procedures và Guidelines',
      body: `Hệ thống tài liệu **Governance** chuyển hóa mục tiêu bảo mật của ban lãnh đạo thành hành động cụ thể hằng ngày.

| Loại tài liệu | Tính bắt buộc | Mức độ chi tiết | Ví dụ thực tế |
|---|---|---|---|
| **Policy** (Chính sách) | **Bắt buộc** (Mandatory) | Cấp cao, định hướng chung của lãnh đạo | Acceptable Use Policy (AUP), Password Policy, BYOD Policy, Data Retention Policy |
| **Standard** (Tiêu chuẩn) | **Bắt buộc** (Mandatory) | Quy định kỹ thuật/thông số cụ thể phải tuân thủ | "Mật khẩu tối thiểu 14 ký tự", "Mã hóa AES-256 cho dữ liệu at rest", "TLS 1.3 bắt buộc" |
| **Procedure / SOP** (Quy trình) | **Bắt buộc** (Mandatory) | Hướng dẫn **từng bước (step-by-step)** để thực thi | Quy trình tạo/thu hồi tài khoản nhân viên mới, quy trình xử lý sự cố Ransomware |
| **Guideline** (Hướng dẫn) | **Khuyến nghị** (Optional) | Gợi ý thực hành tốt nhất (Best Practices), linh hoạt | Gợi ý cách đặt mật khẩu dễ nhớ, khuyến nghị khi làm việc từ xa tại quán cà phê |
| **Playbook / Runbook** | Vận hành chuẩn hóa | Chuỗi hành động lặp lại cho sự cố cụ thể (IR/SOAR) | Playbook xử lý email Phishing, Playbook cô lập endpoint |

> **Lưu ý thi SY0-701:** Chỉ có **Guideline** là **không bắt buộc (recommended/optional)**; cả **Policy, Standard và Procedure** đều mang tính bắt buộc. Cần hướng dẫn từng bước chi tiết cho kỹ thuật viên làm theo → **Procedure / SOP**; cần yêu cầu kỹ thuật cụ thể (như AES-256, độ dài khóa 2048-bit) → **Standard**.`
    },
    {
      heading: 'Quản trị Rủi ro: Định lượng (ALE = SLE × ARO) vs Định tính & Phản ứng Rủi ro',
      body: `**Risk Management** giúp tổ chức cân đối giữa chi phí bảo vệ và mức thiệt hại tiềm tàng (*không bao giờ đầu tư kiểm soát đắt hơn giá trị tài sản cần bảo vệ*).

### 1. Phân tích Rủi ro Định lượng (Quantitative) vs Định tính (Qualitative)
- **Qualitative (Định tính)**: Đánh giá theo mức độ (Thấp / Trung bình / Cao) dựa trên **Risk Matrix** (Xác suất × Tác động), nhanh, dựa nhiều vào kinh nghiệm chuyên gia.
- **Quantitative (Định lượng)**: Tính toán bằng **giá trị tiền tệ cụ thể** với bộ công thức bắt buộc phải thuộc:

\`\`\`text
AV  = Asset Value (Giá trị tài sản)
EF  = Exposure Factor (% giá trị tài sản bị mất nếu sự cố xảy ra, từ 0% đến 100%)
SLE = Single Loss Expectancy = AV * EF  (Thiệt hại kỳ vọng cho 1 lần sự cố)
ARO = Annualized Rate of Occurrence     (Tần suất xảy ra dự kiến trong 1 năm)
ALE = Annualized Loss Expectancy = SLE * ARO (Thiệt hại kỳ vọng mỗi năm)
\`\`\`

**Ví dụ tính nhanh:** Máy chủ trị giá **\$100.000** (AV), nếu bị tấn công sẽ mất **40%** giá trị (EF = 0.4), xác suất xảy ra **2 lần/năm** (ARO = 2):
- \`SLE = 100.000 * 0.4 = 40.000 USD\`
- \`ALE = 40.000 * 2 = 80.000 USD/năm\`
→ Một giải pháp bảo vệ có chi phí \$20.000/năm là **hiệu quả kinh tế** (tiết kiệm ròng \$60.000/năm nếu giảm rủi ro về 0).

### 2. Bốn Chiến lược Phản ứng Rủi ro (Risk Responses)
| Chiến lược | Ý nghĩa | Ví dụ |
|---|---|---|
| **Mitigate** (Giảm thiểu) | Triển khai biện pháp kiểm soát để giảm xác suất hoặc tác động | Cài đặt MFA, vá lỗ hổng, triển khai Firewall/EDR |
| **Transfer / Share** (Chuyển giao) | Chuyển gánh nặng tài chính của rủi ro sang bên thứ ba | Mua **Cyber Insurance** (bảo hiểm an ninh mạng), thuê ngoài (Outsourcing) có cam kết SLA |
| **Avoid** (Tránh né) | Ngừng hẳn hoạt động hoặc loại bỏ hệ thống gây ra rủi ro | Tắt bỏ ứng dụng legacy không còn sinh lời nhưng quá nhiều lỗ hổng |
| **Accept** (Chấp nhận) | Không triển khai thêm kiểm soát vì chi phí khắc phục cao hơn thiệt hại; ghi nhận vào **Risk Register** | Chấp nhận rủi ro còn dư (**Residual Risk**) nằm trong ngưỡng **Risk Appetite / Tolerance** |

> **Lưu ý thi SY0-701:** Mua bảo hiểm an ninh mạng (**Cyber Insurance**) = **Risk Transference**. Phần rủi ro vẫn còn tồn tại sau khi đã áp dụng các biện pháp giảm thiểu gọi là **Residual Risk** (Rủi ro tồn dư).`
    },
    {
      heading: 'Tuân thủ (Compliance), Quyền riêng tư và Các Khung chuẩn Quốc tế',
      body: `### Quy định pháp lý & Tiêu chuẩn ngành trọng tâm
| Chuẩn / Luật | Phạm vi áp dụng | Điểm nhấn quan trọng |
|---|---|---|
| **GDPR** | Dữ liệu cá nhân của công dân EU (áp dụng toàn cầu nếu xử lý dữ liệu cư dân EU) | Báo cáo rò rỉ trong **72 giờ**, **Right to be Forgotten**, vai trò **Data Controller / Data Processor / DPO** |
| **HIPAA** | Dữ liệu sức khỏe (**ePHI**) tại Hoa Kỳ | Bảo vệ quyền riêng tư và an toàn thông tin bệnh nhân |
| **PCI-DSS** | Mọi tổ chức lưu trữ, xử lý hoặc truyền dữ liệu thẻ thanh toán | **Không phải luật nhà nước** mà là tiêu chuẩn bắt buộc của ngành thẻ (Visa, Mastercard...); phân đoạn mạng CDE, mã hóa, quét lỗ hổng định kỳ |
| **ISO/IEC 27001** | Hệ thống quản lý an ninh thông tin (**ISMS**) chuẩn quốc tế | Có thể cấp chứng nhận chính thức bởi tổ chức kiểm toán độc lập |
| **NIST CSF 2.0** | Khung an ninh mạng (Cybersecurity Framework) | 6 hàm cốt lõi: **Govern, Identify, Protect, Detect, Respond, Recover** |
| **SOC 2 Type II** | Báo cáo kiểm toán độc lập cho nhà cung cấp dịch vụ Cloud/SaaS | Đánh giá hiệu quả vận hành kiểm soát bảo mật trong một khoảng thời gian (Trust Services Criteria) |

### Vai trò Dữ liệu (Data Roles) & Phân loại Dữ liệu
- **Data Owner**: Lãnh đạo cấp cao chịu trách nhiệm cuối cùng về phân loại và quyền truy cập dữ liệu.
- **Data Custodian**: Bộ phận IT/DBA trực tiếp vận hành, sao lưu, mã hóa và triển khai quyền kỹ thuật theo yêu cầu Data Owner.
- **Data Controller** (quyết định mục đích/cách xử lý dữ liệu cá nhân) vs **Data Processor** (bên thứ ba xử lý dữ liệu thay mặt Controller, ví dụ nhà cung cấp SaaS).
- **Phân loại dữ liệu**: Public, Internal/Private, Confidential/Sensitive, Restricted; nhận diện **PII** (Personally Identifiable Information) và **PHI**.

> **Lưu ý thi SY0-701:** **PCI-DSS** là tiêu chuẩn hợp đồng của ngành thẻ thanh toán (không phải luật liên bang). **Data Owner** quyết định *ai được truy cập và phân loại dữ liệu*; **Data Custodian** thực hiện *backup, mã hóa và phân quyền kỹ thuật*.`
    },
    {
      heading: 'Kiểm toán (Audits), Kiểm thử Xâm nhập và Quản trị Rủi ro Bên thứ ba',
      body: `### Kiểm toán (Audits) & Đánh giá (Assessments)
- **Internal Audit**: Do bộ phận nội bộ thực hiện để chuẩn bị trước kiểm toán chính thức.
- **External / Independent Audit**: Do đơn vị độc lập bên ngoài thực hiện để cấp chứng nhận (ISO 27001, PCI-DSS, SOC 2) và **Attestation** (chứng thực khách quan).
- **Penetration Testing (Pentest)**: Mô phỏng tấn công có ủy quyền với **Rules of Engagement (RoE)** rõ ràng:
  - *Known Environment (White-box)*: Biết đầy đủ sơ đồ, mã nguồn.
  - *Partially Known (Gray-box)*: Có một phần thông tin/tài khoản thường.
  - *Unknown Environment (Black-box)*: Không có thông tin trước.
  - *Red Team* (tấn công) vs *Blue Team* (phòng thủ) vs *Purple Team* (phối hợp tối ưu phát hiện).

### Hợp đồng & Quản trị Rủi ro Bên thứ ba (Third-Party / Vendor Risk)
| Thỏa thuận | Mục đích pháp lý / vận hành |
|---|---|
| **NDA** (Non-Disclosure Agreement) | Cam kết giữ bí mật thông tin nhạy cảm chia sẻ giữa hai bên |
| **SLA** (Service Level Agreement) | Cam kết mức chất lượng dịch vụ có **chế tài đo lường** (ví dụ uptime 99.95%, thời gian phản hồi sự cố < 1 giờ) |
| **MOU / MOA** | Biên bản ghi nhớ / thỏa thuận hợp tác khung về ý định và trách nhiệm chung (ít ràng buộc pháp lý chặt như hợp đồng thương mại) |
| **MSA** (Master Service Agreement) | Hợp đồng khung tổng thể quy định điều khoản chung cho các dự án dài hạn |
| **SOW** (Statement of Work) | Tài liệu chi tiết phạm vi công việc, sản phẩm bàn giao và tiến độ cho từng dự án cụ thể |
| **BPA / BP** (Business Partnership Agreement) | Thỏa thuận phân chia lợi nhuận, trách nhiệm và rủi ro giữa các đối tác kinh doanh |
| **ISA** (Interconnection Security Agreement) | Quy định yêu cầu kỹ thuật bảo mật khi kết nối trực tiếp hai hệ thống mạng của hai tổ chức (ví dụ VPN B2B) |

> **Lưu ý thi SY0-701:** Kết nối mạng trực tiếp giữa hai công ty đối tác cần ký **ISA (Interconnection Security Agreement)**. Đảm bảo nhà cung cấp Cloud cam kết uptime 99.99% và bồi thường nếu vi phạm → **SLA**. Giữ bí mật tài liệu kỹ thuật trước khi đàm phán → **NDA**.`
    },
  ],
  keyCommands: [
    { cmd: 'oscap xccdf eval --profile xccdf_org.ssgproject.content_profile_cis /usr/share/xml/scap/ssg/content/ssg-rhel9-ds.xml', desc: 'Chạy đánh giá tuân thủ tự động theo chuẩn CIS Benchmark bằng OpenSCAP' },
    { cmd: 'lynis audit system', desc: 'Thực hiện kiểm toán bảo mật nội bộ (Internal Audit) và chấm điểm hardening trên Linux' },
    { cmd: 'auditctl -l', desc: 'Liệt kê các quy tắc ghi nhật ký kiểm toán (Linux Auditd) phục vụ tuân thủ' },
    { cmd: 'aureport --auth --summary', desc: 'Xuất báo cáo tổng hợp sự kiện xác thực phục vụ kiểm toán định kỳ' },
    { cmd: 'gpresult /h compliance-report.html', desc: 'Xuất báo cáo Group Policy đang áp dụng trên Windows để xác minh tuân thủ Standard' },
    { cmd: 'aws configservice describe-compliance-by-config-rule', desc: 'Kiểm tra trạng thái tuân thủ tài nguyên Cloud theo các quy tắc AWS Config' },
    { cmd: 'git log --stat --since="30 days ago"', desc: 'Rà soát lịch sử thay đổi cấu hình/mã nguồn phục vụ kiểm toán Change Management' },
    { cmd: 'chage -l alice', desc: 'Kiểm tra chính sách hết hạn và vòng đời mật khẩu của tài khoản theo Password Standard' },
    { cmd: 'openssl x509 -enddate -noout -in cert.pem', desc: 'Kiểm tra ngày hết hạn chứng chỉ để đảm bảo tuân thủ SLA dịch vụ' },
  ],
  quiz: [
    {
      q: 'Một máy chủ thương mại điện tử có giá trị tài sản (AV) là 200.000 USD. Nếu xảy ra sự cố gián đoạn nghiêm trọng, tổ chức ước tính tổn thất 25% giá trị (EF = 0.25) và sự cố này có khả năng xảy ra 1 lần mỗi 2 năm (ARO = 0.5). Giá trị tổn thất kỳ vọng hằng năm (ALE) là bao nhiêu?',
      options: [
        '10.000 USD',
        '25.000 USD',
        '50.000 USD',
        '100.000 USD',
      ],
      answer: 1,
      explain: 'SLE = AV × EF = 200.000 × 0.25 = 50.000 USD. ALE = SLE × ARO = 50.000 × 0.5 = 25.000 USD/năm.',
    },
    {
      q: 'Ban giám đốc quyết định mua gói bảo hiểm an ninh mạng (Cyber Insurance) trị giá 5 triệu USD để giảm bớt tác động tài chính nếu doanh nghiệp bị tấn công Ransomware. Đây là chiến lược phản ứng rủi ro nào?',
      options: [
        'Risk Avoidance',
        'Risk Mitigation',
        'Risk Transference',
        'Risk Acceptance',
      ],
      answer: 2,
      explain: 'Mua bảo hiểm là ví dụ kinh điển của Risk Transference (chuyển giao gánh nặng tài chính của rủi ro sang bên thứ ba).',
    },
    {
      q: 'Trong hệ thống tài liệu quản trị bảo mật, loại tài liệu nào cung cấp các khuyến nghị thực hành tốt nhất (Best Practices) và KHÔNG mang tính bắt buộc tuân thủ?',
      options: [
        'Policy',
        'Standard',
        'Procedure (SOP)',
        'Guideline',
      ],
      answer: 3,
      explain: 'Policy, Standard và Procedure đều mang tính bắt buộc (mandatory), chỉ có Guideline là tài liệu khuyến nghị (optional/recommended).',
    },
    {
      q: 'Hai tập đoàn chuẩn bị thiết lập đường hầm VPN Site-to-Site trực tiếp để trao đổi dữ liệu đơn hàng tự động giữa hai hệ thống ERP. Thỏa thuận nào quy định chi tiết các yêu cầu kỹ thuật bảo mật cho kết nối liên mạng này?',
      options: [
        'NDA (Non-Disclosure Agreement)',
        'ISA (Interconnection Security Agreement)',
        'AUP (Acceptable Use Policy)',
        'MOU (Memorandum of Understanding)',
      ],
      answer: 1,
      explain: 'ISA (Interconnection Security Agreement) quy định các tiêu chuẩn kỹ thuật, mã hóa và trách nhiệm bảo mật khi nối trực tiếp hệ thống mạng của hai tổ chức.',
    },
    {
      q: 'Theo mô hình quản trị dữ liệu chuẩn, hai phát biểu nào sau đây phân biệt đúng vai trò của Data Owner và Data Custodian? (Chọn 2)',
      options: [
        'Data Owner là lãnh đạo chịu trách nhiệm phân loại dữ liệu và phê duyệt quyền truy cập',
        'Data Custodian là kỹ thuật viên IT/DBA trực tiếp thực hiện sao lưu, mã hóa và cấu hình quyền truy cập hằng ngày',
        'Data Custodian chịu trách nhiệm pháp lý cuối cùng về mục đích thu thập dữ liệu',
        'Data Owner trực tiếp cấu hình câu lệnh backup và vá lỗ hổng database',
        'Hai vai trò này bắt buộc do cùng một người kiêm nhiệm',
      ],
      answer: [0, 1],
      explain: 'Data Owner chịu trách nhiệm quản trị và phân loại dữ liệu; Data Custodian thực thi các tác vụ kỹ thuật (backup, encryption, access provisioning) theo chỉ đạo của Data Owner.',
    },
    {
      q: 'Một doanh nghiệp bán lẻ tại Việt Nam có khách hàng là công dân Liên minh Châu Âu (EU) và bị rò rỉ cơ sở dữ liệu chứa thông tin cá nhân (PII) của họ. Theo quy định GDPR, thời hạn tối đa để thông báo cho cơ quan giám sát bảo vệ dữ liệu kể từ khi phát hiện sự cố là bao lâu?',
      options: [
        '24 giờ',
        '72 giờ',
        '14 ngày',
        '30 ngày',
      ],
      answer: 1,
      explain: 'GDPR yêu cầu Data Controller thông báo sự cố rò rỉ dữ liệu cá nhân cho cơ quan giám sát có thẩm quyền trong vòng không quá 72 giờ kể từ khi biết về sự cố.',
    },
    {
      q: 'Sau khi triển khai tường lửa WAF và bật MFA để giảm rủi ro cho cổng thanh toán, bộ phận quản trị rủi ro xác định vẫn còn một phần rủi ro nhỏ không thể triệt tiêu hoàn toàn nhưng nằm trong ngưỡng chấp nhận của công ty. Phần rủi ro này gọi là gì?',
      options: [
        'Inherent Risk',
        'Residual Risk',
        'Risk Avoidance',
        'Single Loss Expectancy',
      ],
      answer: 1,
      explain: 'Residual Risk (rủi ro tồn dư) là phần rủi ro còn lại sau khi tổ chức đã áp dụng các biện pháp kiểm soát giảm thiểu.',
    },
    {
      q: 'Trước khi ký hợp đồng sử dụng dịch vụ của một nhà cung cấp SaaS lưu trữ dữ liệu khách hàng, tổ chức muốn có bằng chứng kiểm toán độc lập xác nhận các kiểm soát bảo mật của nhà cung cấp hoạt động hiệu quả xuyên suốt 12 tháng qua. Tài liệu nào nên yêu cầu?',
      options: [
        'SOC 2 Type II Report',
        'Acceptable Use Policy (AUP)',
        'Network Diagram nội bộ',
        'Danh sách mật khẩu quản trị viên',
      ],
      answer: 0,
      explain: 'SOC 2 Type II đánh giá cả thiết kế lẫn hiệu quả vận hành thực tế của các kiểm soát bảo mật tại nhà cung cấp dịch vụ trong một khoảng thời gian (thường 6–12 tháng).',
    },
    {
      q: 'Khung an ninh mạng NIST CSF 2.0 bao gồm 6 chức năng (Functions) cốt lõi nào?',
      options: [
        'Preparation, Identification, Containment, Eradication, Recovery, Lessons Learned',
        'Govern, Identify, Protect, Detect, Respond, Recover',
        'Confidentiality, Integrity, Availability, Authentication, Authorization, Accounting',
        'Plan, Do, Check, Act, Audit, Certify',
      ],
      answer: 1,
      explain: 'NIST Cybersecurity Framework (CSF) 2.0 bổ sung hàm Govern bên cạnh 5 hàm truyền thống: Govern, Identify, Protect, Detect, Respond, Recover.',
    },
    {
      q: 'Trước khi thuê một đơn vị bên ngoài thực hiện kiểm thử xâm nhập (Penetration Testing) vào hệ thống mạng doanh nghiệp, tài liệu nào bắt buộc phải thống nhất và ký kết nhằm quy định rõ phạm vi IP được phép thử nghiệm, khung giờ và các hành động bị cấm?',
      options: [
        'Rules of Engagement (RoE)',
        'Business Continuity Plan (BCP)',
        'Certificate Signing Request (CSR)',
        'Chain of Custody',
      ],
      answer: 0,
      explain: 'Rules of Engagement (RoE) xác định rõ phạm vi, giới hạn kỹ thuật, thời gian, đầu mối liên hệ khẩn cấp và ủy quyền pháp lý cho cuộc kiểm thử xâm nhập.',
    },
  ],
};
