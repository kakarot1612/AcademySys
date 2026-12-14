export default {
  id: 'secplus-cloud-resilience',
  exam: 'SECPLUS',
  domain: 'Security Architecture',
  title: 'Bảo mật Cloud, Container & Phục hồi hệ thống',
  summary: 'Mô hình trách nhiệm chung (Shared Responsibility IaaS/PaaS/SaaS), bảo mật Microservices/Container và IaC, High Availability, chiến lược Backup 3-2-1, chỉ số RPO/RTO/MTTR/MTBF, Cold/Warm/Hot Site và BCP/DRP.',
  order: 6,
  sections: [
    {
      heading: 'Cloud Shared Responsibility Model (IaaS, PaaS, SaaS)',
      body: `Trong điện toán đám mây, bảo mật là trách nhiệm chung giữa **Cloud Service Provider (CSP)** và **Khách hàng (Customer)**. Nguyên tắc vàng: *CSP chịu trách nhiệm bảo mật **CỦA** đám mây (Security OF the Cloud); Khách hàng chịu trách nhiệm bảo mật **TRONG** đám mây (Security IN the Cloud)*.

| Lớp trách nhiệm | On-Premises | IaaS (EC2, Azure VM) | PaaS (App Service, RDS) | SaaS (M365, Salesforce) |
|---|---|---|---|---|
| **Data & Classification** | Customer | **Customer** | **Customer** | **Customer** |
| **IAM & Endpoints** | Customer | **Customer** | **Customer** | **Customer** |
| **Applications** | Customer | **Customer** | **Customer** | CSP |
| **OS, Patching & Host Firewall** | Customer | **Customer** | CSP | CSP |
| **Hypervisor & Virtualization** | Customer | CSP | CSP | CSP |
| **Physical Datacenter & Hardware** | Customer | CSP | CSP | CSP |

### Công cụ bảo mật Cloud chuyên dụng
- **CASB (Cloud Access Security Broker)**: Điểm thực thi chính sách giữa người dùng và dịch vụ SaaS (phát hiện Shadow IT, áp dụng DLP, kiểm soát truy cập).
- **CSPM (Cloud Security Posture Management)**: Tự động quét và phát hiện cấu hình sai trên cloud (ví dụ: S3 bucket mở public, Security Group mở \`0.0.0.0/0\` cho SSH/RDP).
- **Serverless (FaaS)**: Khách hàng chỉ viết hàm code (AWS Lambda), CSP lo toàn bộ server/scaling — giảm bề mặt tấn công OS nhưng cần bảo mật quyền IAM của hàm và thư viện phụ thuộc.

> **Lưu ý thi SY0-701:** Dù dùng IaaS, PaaS hay SaaS, **dữ liệu (Data)** và **quản lý danh tính/quyền truy cập (IAM)** **luôn là trách nhiệm của Khách hàng**. Trong **IaaS**, khách hàng phải tự vá hệ điều hành (Guest OS); sang **PaaS**, CSP lo vá OS.`
    },
    {
      heading: 'Bảo mật Container, Microservices và Infrastructure as Code (IaC)',
      body: `### Container vs Virtual Machine
- **VM** ảo hóa phần cứng thông qua **Hypervisor**, mỗi VM chạy một hệ điều hành riêng (cô lập mạnh, nhưng nặng). Rủi ro đặc thù: **VM Escape** (thoát khỏi VM sang Host/Hypervisor) và **VM Sprawl** (tạo quá nhiều VM không được quản lý/vá lỗi).
- **Container** (Docker, Kubernetes) chia sẻ chung **Host OS Kernel**, đóng gói ứng dụng và thư viện thành image nhẹ, khởi động nhanh. Rủi ro đặc thù: **Container Escape**, dùng base image chứa lỗ hổng, chạy container với quyền \`root\`.

### Microservices & API Security
- Kiến trúc **Microservices** chia ứng dụng thành nhiều dịch vụ nhỏ giao tiếp qua API (REST/gRPC).
- Bảo mật bằng **API Gateway** (xác thực OAuth/JWT, rate limiting), **Service Mesh** (mã hóa **mTLS** giữa các microservice), và nguyên tắc **Immutable Infrastructure** (không sửa/SSH vào server đang chạy; khi cập nhật thì build image mới và thay thế hoàn toàn).

### Infrastructure as Code (IaC) Security
- Công cụ như **Terraform**, **Ansible**, **CloudFormation** định nghĩa hạ tầng bằng tệp mã nguồn.
- **Lợi ích bảo mật**: Nhất quán, chống **Configuration Drift** (sai lệch cấu hình theo thời gian), dễ kiểm toán bằng Git, tự động quét bảo mật tĩnh (SAST/IaC scanning) trong pipeline CI/CD trước khi triển khai.
- **Rủi ro**: Hardcode mật khẩu/API key trong tệp mã nguồn → khắc phục bằng Secrets Manager (HashiCorp Vault, AWS Secrets Manager).

\`\`\`hcl
# Ví dụ Terraform tuân thủ bảo mật: mã hóa và chặn truy cập công khai S3
resource "aws_s3_bucket_public_access_block" "secure_bucket" {
  bucket                  = aws_s3_bucket.data.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}
\`\`\`

> **Lưu ý thi SY0-701:** Phân biệt lợi ích của **IaC** (tự động hóa, tái lập giống hệt nhau, loại bỏ lỗi cấu hình thủ công và Configuration Drift) và **Container** (dùng chung nhân Host OS nên phải quét image và không chạy bằng quyền \`root\`).`
    },
    {
      heading: 'High Availability (HA), RAID và Chiến lược Backup 3-2-1',
      body: `**Resilience** (khả năng chống chịu và phục hồi) đảm bảo tính **Availability** trước sự cố phần cứng, thiên tai hoặc tấn công Ransomware.

### High Availability & Redundancy
- **Loại bỏ Single Point of Failure (SPOF)**: Dự phòng nguồn điện (**UPS** cho ngắn hạn, **Generator** cho dài hạn), đa đường truyền ISP, cặp Firewall/Router HA (Active-Active hoặc Active-Passive), **Multi-AZ / Multi-Region** trên Cloud.
- **RAID (Redundant Array of Independent Disks)**:
  - **RAID 0**: Striping (tăng tốc độ, **không** dự phòng — hỏng 1 ổ mất hết).
  - **RAID 1**: Mirroring (nhân bản 2 ổ, chịu hỏng 1 ổ).
  - **RAID 5**: Striping + Parity phân tán (tối thiểu 3 ổ, chịu hỏng 1 ổ).
  - **RAID 6**: Striping + Double Parity (tối thiểu 4 ổ, chịu hỏng 2 ổ).
  - **RAID 10 (1+0)**: Kết hợp Mirroring và Striping (tối thiểu 4 ổ, hiệu năng cao + dự phòng tốt).

### Các loại Backup và Quy tắc 3-2-1
| Loại Backup | Dữ liệu sao lưu | Tốc độ sao lưu | Tốc độ khôi phục |
|---|---|---|---|
| **Full** | Toàn bộ dữ liệu | Chậm nhất | Nhanh nhất (chỉ cần 1 bản) |
| **Incremental** | Chỉ dữ liệu thay đổi kể từ lần backup **gần nhất** (Full hoặc Incremental) | Nhanh nhất | Chậm nhất (cần Full + tất cả các bản Incremental theo thứ tự) |
| **Differential** | Toàn bộ dữ liệu thay đổi kể từ lần **Full Backup gần nhất** | Trung bình | Nhanh hơn Incremental (chỉ cần Full + bản Differential mới nhất) |

- **Quy tắc Backup 3-2-1**: Lưu **3** bản sao dữ liệu, trên **2** loại phương tiện lưu trữ khác nhau, trong đó ít nhất **1** bản lưu **Off-site / Air-gapped / Immutable (WORM)** để chống Ransomware mã hóa luôn cả bản sao lưu.

> **Lưu ý thi SY0-701:** Cần **tốc độ khôi phục nhanh hơn** giữa Incremental và Differential → chọn **Differential** (chỉ cần bản Full + 1 bản Differential cuối). Cần **tốc độ backup nhanh nhất và tốn ít dung lượng nhất** → **Incremental**.`
    },
    {
      heading: 'Chỉ số Phục hồi (RPO, RTO, MTTR, MTBF) và Site Dự phòng (BCP/DRP)',
      body: `### 4 Chỉ số khôi phục bắt buộc phải thuộc
| Chỉ số | Tên đầy đủ | Ý nghĩa thực tế |
|---|---|---|
| **RPO** | Recovery Point Objective | Lượng **dữ liệu tối đa chấp nhận mất** tính bằng thời gian (quyết định tần suất backup/replication). Ví dụ RPO = 15 phút → backup/replicate mỗi 15 phút |
| **RTO** | Recovery Time Objective | **Thời gian tối đa chấp nhận downtime** để đưa hệ thống hoạt động trở lại |
| **MTTR** | Mean Time to Repair / Recover | Thời gian trung bình thực tế để sửa chữa/khôi phục một thiết bị hoặc dịch vụ bị lỗi |
| **MTBF** | Mean Time Between Failures | Thời gian hoạt động trung bình giữa hai lần hỏng hóc (đo độ tin cậy phần cứng) |

### So sánh Site dự phòng thảm họa (Recovery Sites)
| Loại Site | Hạ tầng sẵn có | Dữ liệu | Chi phí | RTO (Thời gian chuyển đổi) |
|---|---|---|---|---|
| **Cold Site** | Chỉ có mặt bằng, điện, điều hòa, đường truyền | Không có thiết bị/dữ liệu | Thấp nhất | Rất lâu (nhiều ngày – vài tuần) |
| **Warm Site** | Có sẵn rack, server, mạng cơ bản | Backup định kỳ (chưa đồng bộ real-time) | Trung bình | Vài giờ – vài ngày |
| **Hot Site** | Hạ tầng giống hệt production, chạy sẵn | Đồng bộ dữ liệu gần như real-time | Cao nhất | Rất nhanh (vài phút – gần như tức thời) |

### BCP vs DRP và Kiểm thử kế hoạch
- **BCP (Business Continuity Plan)**: Kế hoạch tổng thể duy trì hoạt động kinh doanh cốt lõi khi có thảm họa (con người, quy trình, địa điểm thay thế, chuỗi cung ứng).
- **DRP (Disaster Recovery Plan)**: Một phần của BCP, tập trung khôi phục **hạ tầng IT, dữ liệu và ứng dụng**.
- **BIA (Business Impact Analysis)**: Phân tích xác định quy trình kinh doanh trọng yếu, từ đó thiết lập **RPO, RTO, MTD** (Maximum Tolerable Downtime).
- **Các mức kiểm thử**: Checklist Review → **Tabletop Exercise** (thảo luận kịch bản) → **Simulation** → **Parallel Test** (chạy song song không ngắt chính) → **Full Interruption / Failover Test** (chuyển mạch thật).

> **Lưu ý thi SY0-701:** Mẹo nhớ nhanh: **RPO** = mất bao nhiêu **P**oint-in-time dữ liệu (liên quan tần suất backup); **RTO** = mất bao nhiêu **T**ime downtime để khôi phục. Nếu đề yêu cầu RTO gần bằng 0 và không giới hạn ngân sách → **Hot Site**; nếu ngân sách rất hạn hẹp và chấp nhận downtime nhiều ngày → **Cold Site**.`
    },
  ],
  keyCommands: [
    { cmd: 'trivy image myapp:1.0', desc: 'Quét lỗ hổng CVE và cấu hình sai trong Container Image trước khi triển khai' },
    { cmd: 'docker run --read-only --user 1000:1000 myapp:1.0', desc: 'Chạy container với filesystem chỉ đọc và user không phải root (Least Privilege)' },
    { cmd: 'terraform plan', desc: 'Xem trước thay đổi hạ tầng IaC để phát hiện Configuration Drift trước khi apply' },
    { cmd: 'checkov -d ./terraform', desc: 'Quét tĩnh mã IaC phát hiện cấu hình bảo mật sai trên Cloud (CSPM/Shift-Left)' },
    { cmd: 'kubectl get networkpolicies -A', desc: 'Kiểm tra chính sách phân đoạn mạng (Microsegmentation) trong Kubernetes' },
    { cmd: 'rsync -avz --delete /data/ backup@offsite:/backups/data/', desc: 'Đồng bộ sao lưu dữ liệu sang máy chủ dự phòng Off-site' },
    { cmd: 'mdadm --detail /dev/md0', desc: 'Kiểm tra trạng thái mảng đĩa RAID dự phòng trên Linux' },
    { cmd: 'aws s3api get-public-access-block --bucket corp-data', desc: 'Kiểm tra cấu hình chặn truy cập công khai cho kho lưu trữ S3' },
    { cmd: 'chattr +i /backups/immutable-archive.tar.gz', desc: 'Gắn thuộc tính bất biến (Immutable) cho tệp sao lưu trên Linux' },
  ],
  quiz: [
    {
      q: 'Trong mô hình Shared Responsibility của Cloud, khi doanh nghiệp sử dụng dịch vụ PaaS (như Azure App Service hoặc AWS RDS), hai hạng mục nào vẫn thuộc trách nhiệm bảo mật của Khách hàng? (Chọn 2)',
      options: [
        'Vá lỗ hổng bảo mật cho hệ điều hành máy chủ (OS Patching)',
        'Bảo mật và phân loại dữ liệu lưu trữ (Data Security)',
        'Quản lý danh tính và phân quyền người dùng (IAM)',
        'Bảo mật vật lý trung tâm dữ liệu',
        'Cập nhật firmware cho Hypervisor',
      ],
      answer: [1, 2],
      explain: 'Trong mọi mô hình Cloud (IaaS, PaaS, SaaS), dữ liệu và quản lý danh tính/truy cập (IAM) luôn thuộc trách nhiệm của khách hàng. Với PaaS, CSP quản lý phần cứng, hypervisor và OS.',
    },
    {
      q: 'Một tổ chức triển khai sao lưu toàn bộ (Full Backup) vào Chủ Nhật hằng tuần và sao lưu **Differential** từ Thứ Hai đến Thứ Bảy. Nếu máy chủ hỏng vào sáng Thứ Năm, quản trị viên cần tối thiểu bao nhiêu bản sao lưu để khôi phục dữ liệu mới nhất?',
      options: [
        '1 bản (chỉ bản Differential Thứ Tư)',
        '2 bản (bản Full Chủ Nhật và bản Differential Thứ Tư)',
        '4 bản (bản Full Chủ Nhật và các bản Thứ Hai, Thứ Ba, Thứ Tư)',
        '5 bản',
      ],
      answer: 1,
      explain: 'Differential backup lưu mọi thay đổi kể từ lần Full Backup gần nhất, do đó khi khôi phục chỉ cần đúng 2 bản: bản Full gần nhất và bản Differential mới nhất.',
    },
    {
      q: 'Ban lãnh đạo yêu cầu nếu trung tâm dữ liệu chính gặp sự cố, hệ thống thanh toán phải hoạt động trở lại trong vòng tối đa 15 phút và lượng giao dịch bị mất không được vượt quá 1 phút. Hai giá trị này tương ứng với chỉ số nào?',
      options: [
        'MTTR = 15 phút; MTBF = 1 phút',
        'RTO = 15 phút; RPO = 1 phút',
        'RPO = 15 phút; RTO = 1 phút',
        'SLE = 15 phút; ARO = 1 phút',
      ],
      answer: 1,
      explain: 'RTO (Recovery Time Objective) là thời gian downtime tối đa chấp nhận được (15 phút); RPO (Recovery Point Objective) là lượng dữ liệu tối đa chấp nhận mất theo thời gian (1 phút).',
    },
    {
      q: 'Doanh nghiệp cần một địa điểm dự phòng thảm họa có sẵn tủ rack, máy chủ và kết nối mạng, nhưng chấp nhận mất khoảng 12 giờ để khôi phục dữ liệu từ bản backup nhằm cân bằng giữa chi phí và thời gian phục hồi. Loại site nào phù hợp nhất?',
      options: [
        'Cold Site',
        'Warm Site',
        'Hot Site',
        'Air-Gapped Site',
      ],
      answer: 1,
      explain: 'Warm Site có sẵn hạ tầng phần cứng/mạng nhưng chưa đồng bộ dữ liệu real-time, chi phí vừa phải và RTO tính bằng vài giờ đến 1-2 ngày.',
    },
    {
      q: 'Lợi ích bảo mật nổi bật nhất của việc triển khai hạ tầng đám mây bằng Infrastructure as Code (IaC) kết hợp quy trình CI/CD là gì?',
      options: [
        'Loại bỏ hoàn toàn nhu cầu mã hóa dữ liệu trên Cloud',
        'Đảm bảo cấu hình nhất quán, tự động kiểm tra bảo mật trước triển khai và ngăn Configuration Drift',
        'Chuyển toàn bộ trách nhiệm bảo mật dữ liệu sang cho nhà cung cấp Cloud',
        'Ngăn chặn hoàn toàn mọi cuộc tấn công DDoS tầng ứng dụng',
      ],
      answer: 1,
      explain: 'IaC giúp định nghĩa hạ tầng bằng mã nguồn có kiểm soát phiên bản, tái lập chính xác cấu hình chuẩn, quét lỗi tự động trước khi deploy và hạn chế Configuration Drift.',
    },
    {
      q: 'Để ngăn chặn Ransomware mã hóa luôn các bản sao lưu trên mạng, chiến lược Backup 3-2-1 khuyến nghị đặc điểm nào cho ít nhất một bản sao lưu?',
      options: [
        'Lưu trên cùng phân vùng ổ đĩa với máy chủ dữ liệu để khôi phục nhanh',
        'Lưu ở vị trí Off-site / Air-gapped hoặc kho lưu trữ bất biến (Immutable / WORM)',
        'Sử dụng RAID 0 để tăng tốc độ ghi backup',
        'Chỉ sử dụng bản sao lưu Incremental mà không cần Full Backup',
      ],
      answer: 1,
      explain: 'Bản sao lưu Off-site, Air-gapped hoặc Immutable (Write-Once-Read-Many) không thể bị sửa đổi hoặc mã hóa bởi Ransomware ngay cả khi mạng nội bộ bị chiếm quyền.',
    },
    {
      q: 'Nhóm bảo mật cần một giải pháp nằm giữa nhân viên và các ứng dụng SaaS để phát hiện Shadow IT, áp dụng chính sách DLP và kiểm soát tải xuống tệp nhạy cảm. Công nghệ nào phù hợp nhất?',
      options: [
        'CASB (Cloud Access Security Broker)',
        'SIEM',
        'Network TAP',
        'HSM',
      ],
      answer: 0,
      explain: 'CASB chuyên giám sát và thực thi chính sách bảo mật (Shadow IT discovery, DLP, access control) cho các dịch vụ Cloud/SaaS.',
    },
    {
      q: 'Khi bảo mật môi trường Container (Docker/Kubernetes), rủi ro nghiêm trọng nào xảy ra nếu một tiến trình độc hại khai thác lỗ hổng nhân Linux dùng chung để truy cập vào máy chủ vật lý (Host)?',
      options: [
        'VLAN Hopping',
        'Container Escape',
        'ARP Poisoning',
        'Typosquatting',
      ],
      answer: 1,
      explain: 'Vì các container chia sẻ chung Host OS Kernel, Container Escape cho phép kẻ tấn công thoát ra khỏi lớp cô lập của container để chiếm quyền trên máy chủ Host.',
    },
    {
      q: 'Mảng đĩa RAID nào vừa cung cấp hiệu năng đọc/ghi cao nhờ striping, vừa chịu lỗi tốt nhờ mirroring (yêu cầu tối thiểu 4 ổ đĩa)?',
      options: [
        'RAID 0',
        'RAID 1',
        'RAID 5',
        'RAID 10',
      ],
      answer: 3,
      explain: 'RAID 10 (1+0) kết hợp tốc độ của Striping (RAID 0) và khả năng dự phòng của Mirroring (RAID 1), yêu cầu tối thiểu 4 ổ đĩa.',
    },
    {
      q: 'Tài liệu nào được thực hiện trước khi xây dựng BCP/DRP nhằm xác định các quy trình kinh doanh trọng yếu, mức thiệt hại khi gián đoạn và làm cơ sở đặt ra các chỉ số RPO/RTO?',
      options: [
        'SLA (Service Level Agreement)',
        'BIA (Business Impact Analysis)',
        'NDA (Non-Disclosure Agreement)',
        'MOU (Memorandum of Understanding)',
      ],
      answer: 1,
      explain: 'Business Impact Analysis (BIA) đánh giá mức độ quan trọng của từng quy trình/hệ thống và tác động khi ngừng hoạt động, từ đó xác định RPO, RTO và MTD.',
    },
  ],
};
