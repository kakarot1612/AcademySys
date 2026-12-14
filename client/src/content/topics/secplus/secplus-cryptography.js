export default {
  id: 'secplus-cryptography',
  exam: 'SECPLUS',
  domain: 'General Security Concepts',
  title: 'Mật mã học & PKI',
  summary: 'Mã hóa đối xứng (AES, ChaCha20), bất đối xứng (RSA, ECC), hàm băm (SHA-256, bcrypt), chữ ký số, hạ tầng PKI/CA/CRL/OCSP, TLS 1.3, IPsec, HSM/TPM và Salting/Key Stretching.',
  order: 2,
  sections: [
    {
      heading: 'Mã hóa Đối xứng (Symmetric) vs Bất đối xứng (Asymmetric)',
      body: `Mật mã học hiện đại kết hợp hai nhóm thuật toán để vừa đạt **tốc độ cao** (Symmetric) vừa giải quyết bài toán **trao đổi khóa an toàn** (Asymmetric).

| Tiêu chí | Symmetric (Đối xứng) | Asymmetric (Bất đối xứng) |
|---|---|---|
| **Khóa sử dụng** | 1 khóa chung (Shared Secret Key) | Cặp khóa: Public Key & Private Key |
| **Tốc độ** | Rất nhanh, phù hợp mã hóa dữ liệu lớn (bulk data) | Chậm hơn nhiều, dùng để trao đổi khóa & chữ ký số |
| **Vấn đề chính** | Phân phối khóa an toàn (Key Distribution) | Chi phí tính toán cao |
| **Thuật toán tiêu biểu** | **AES** (128/192/256-bit), **ChaCha20**, 3DES (cũ), Blowfish | **RSA** (2048/4096-bit), **ECC/ECDSA** (256/384-bit), **Diffie-Hellman (DH/ECDHE)** |

### Chế độ hoạt động của Block Cipher (AES)
- **ECB (Electronic Codebook)**: Không an toàn — cùng một block plaintext luôn cho ra cùng ciphertext (lộ mẫu dữ liệu).
- **CBC (Cipher Block Chaining)**: Dùng **IV (Initialization Vector)** và XOR với block trước; cần padding.
- **GCM (Galois/Counter Mode)**: Chế độ **AEAD** (Authenticated Encryption with Associated Data) — vừa mã hóa (Confidentiality) vừa xác thực toàn vẹn (Integrity), hiệu năng cao, chuẩn mặc định trong TLS 1.3 và IPsec hiện đại.

### Trao đổi khóa & Perfect Forward Secrecy (PFS)
- **Diffie-Hellman (DHE / ECDHE)**: Tạo khóa phiên tạm thời (*ephemeral*). Nếu Private Key của máy chủ bị lộ trong tương lai, các phiên giao tiếp đã ghi lại trước đó **vẫn không thể giải mã** — gọi là **Perfect Forward Secrecy (PFS)**.
- **ECC (Elliptic Curve Cryptography)**: Đạt mức bảo mật tương đương RSA với kích thước khóa nhỏ hơn nhiều (ECC 256-bit ≈ RSA 3072-bit), lý tưởng cho thiết bị di động và IoT.

> **Lưu ý thi SY0-701:** Nếu câu hỏi nhắc đến thiết bị IoT/mobile tài nguyên thấp cần mã hóa bất đối xứng → chọn **ECC**. Cần mã hóa nhanh dữ liệu dung lượng lớn (Full Disk Encryption, VPN data) → **AES-GCM** hoặc **ChaCha20-Poly1305**.`
    },
    {
      heading: 'Hashing, Salting, Key Stretching và Digital Signatures',
      body: `**Hàm băm (Cryptographic Hash Function)** biến đổi dữ liệu độ dài bất kỳ thành chuỗi cố định (*digest*) theo một chiều (one-way) và chống va chạm (*collision-resistant*).

| Thuật toán | Độ dài | Trạng thái SY0-701 |
|---|---|---|
| **MD5** | 128-bit | Đã bị bẻ gãy (collision), **không dùng** cho bảo mật |
| **SHA-1** | 160-bit | Lỗi thời (deprecated), dễ xảy ra collision |
| **SHA-256 / SHA-512 (SHA-2)** | 256 / 512-bit | Tiêu chuẩn an toàn hiện hành |
| **SHA-3 (Keccak)** | 224–512-bit | Tiêu chuẩn hiện đại thay thế cấu trúc Merkle-Damgård |

### Bảo vệ mật khẩu: Salting & Key Stretching
- **Salting**: Thêm một chuỗi ngẫu nhiên duy nhất cho từng người dùng trước khi băm → vô hiệu hóa **Rainbow Table** và làm hai mật khẩu giống nhau cho ra hash khác nhau.
- **Pepper**: Chuỗi bí mật lưu riêng ở cấp ứng dụng/HSM (không lưu chung trong bảng database).
- **Key Stretching**: Lặp hàm băm hàng nghìn lần hoặc tiêu tốn RAM để làm chậm tấn công brute-force: **PBKDF2**, **bcrypt**, **scrypt**, **Argon2** (khuyến nghị hàng đầu hiện nay).

### Digital Signature & HMAC
- **HMAC (Hash-based Message Authentication Code)**: Kết hợp Hash + Shared Secret Key → đảm bảo Integrity + Authenticity (nhưng không có Non-Repudiation vì cả hai bên đều biết chung khóa).
- **Digital Signature**: Người gửi băm thông điệp rồi mã hóa hash bằng **Private Key** của mình. Người nhận giải mã bằng **Public Key** của người gửi để kiểm tra → đảm bảo **Integrity + Authenticity + Non-Repudiation**.

\`\`\`bash
# Tạo cặp khóa RSA, ký số một tệp và xác minh chữ ký bằng OpenSSL
openssl genpkey -algorithm RSA -out private.pem -pkeyopt rsa_keygen_bits:2048
openssl rsa -in private.pem -pubout -out public.pem
openssl dgst -sha256 -sign private.pem -out doc.sig document.pdf
openssl dgst -sha256 -verify public.pem -signature doc.sig document.pdf
\`\`\`

> **Lưu ý thi SY0-701:** Mã hóa bằng **Public Key của người nhận** để bảo mật (Confidentiality); ký bằng **Private Key của người gửi** để xác thực và chống chối bỏ (Digital Signature). Chống Rainbow Table → **Salting**; làm chậm brute-force → **Key Stretching (bcrypt/PBKDF2/Argon2)**.`
    },
    {
      heading: 'Hạ tầng PKI, Certificate Authorities, CRL và OCSP',
      body: `**PKI (Public Key Infrastructure)** là hệ sinh thái quản lý vòng đời chứng chỉ số (**X.509**), gắn kết một Public Key với danh tính thực thể (domain, user, server).

### Các thành phần chính của PKI
- **Root CA**: Đỉnh của chuỗi tin cậy (*Chain of Trust*), tự ký (*self-signed*), thường giữ **offline** để bảo vệ tuyệt đối.
- **Intermediate (Subordinate) CA**: Được Root CA ký, trực tiếp cấp chứng chỉ cho thực thể cuối.
- **RA (Registration Authority)**: Xác minh danh tính người yêu cầu trước khi CA ký cấp chứng chỉ.
- **CSR (Certificate Signing Request)**: Tệp chứa Public Key và thông tin định danh (CN, SAN) gửi tới CA.

### Các loại chứng chỉ thường gặp
| Loại chứng chỉ | Phạm vi áp dụng |
|---|---|
| **Wildcard** | Một domain và tất cả subdomain cấp 1 (ví dụ: \`*.example.com\`, nhưng không khớp \`a.b.example.com\`) |
| **SAN (Subject Alternative Name)** | Nhiều domain khác nhau trên 1 chứng chỉ (ví dụ: \`app.vn\`, \`api.vn\`, \`mail.org\`) |
| **Self-Signed** | Tự ký, không qua CA công cộng; chỉ dùng cho lab/nội bộ, gây cảnh báo trên trình duyệt |
| **Code Signing** | Ký phần mềm/script để chứng minh nhà phát hành và tính toàn vẹn |

### Kiểm tra thu hồi chứng chỉ (Revocation)
- **CRL (Certificate Revocation List)**: Danh sách định kỳ các serial chứng chỉ bị thu hồi do CA phát hành. Nhược điểm: có độ trễ và danh sách có thể rất lớn.
- **OCSP (Online Certificate Status Protocol)**: Truy vấn thời gian thực (real-time) trạng thái một chứng chỉ (Good / Revoked / Unknown).
- **OCSP Stapling**: Web server tự lấy phản hồi OCSP đã ký từ CA và "đính kèm" ngay trong TLS handshake → giảm độ trễ và bảo vệ quyền riêng tư của client (client không phải kết nối thẳng tới CA).

> **Lưu ý thi SY0-701:** Khi tổ chức cần bảo mật nhiều tên miền khác nhau (\`site1.com\`, \`site2.net\`) bằng 1 chứng chỉ duy nhất → **SAN Certificate**. Cần kiểm tra thu hồi chứng chỉ theo thời gian thực mà không làm lộ lịch sử duyệt web của client cho CA → **OCSP Stapling**.`
    },
    {
      heading: 'TLS 1.3, IPsec và Bảo vệ Dữ liệu theo Trạng thái',
      body: `### Ba trạng thái dữ liệu (Data States)
1. **Data at Rest** (Lưu trữ): Bảo vệ bằng Full Disk Encryption (**BitLocker**, **FileVault**, **LUKS**), Database Encryption (**TDE**), mã hóa file/volume (AES-256).
2. **Data in Transit / Motion** (Truyền tải): Bảo vệ bằng **TLS 1.3**, **IPsec**, **SSH**, **SFTP**, **HTTPS**, **SMTPS**.
3. **Data in Use** (Đang xử lý trong RAM/CPU): Bảo vệ bằng **Enclaves / Confidential Computing** (Intel SGX, AMD SEV), **Homomorphic Encryption** (tính toán trực tiếp trên dữ liệu mã hóa).

### TLS 1.3 (Transport Layer Security)
- Chỉ cần **1-RTT** handshake (nhanh hơn TLS 1.2 cần 2-RTT), hỗ trợ **0-RTT** resumption.
- Loại bỏ hoàn toàn các thuật toán yếu: RSA key exchange (không PFS), RC4, SHA-1, CBC mode, compression.
- **Bắt buộc** dùng **ECDHE** (đảm bảo PFS) và **AEAD** ciphers (AES-GCM, ChaCha20-Poly1305).

### IPsec (Layer 3 VPN)
| Thành phần | Chức năng |
|---|---|
| **IKE (Phase 1 & Phase 2)** | Thương lượng SA (Security Association) và trao đổi khóa qua UDP 500 / 4500 (NAT-T) |
| **AH (Authentication Header)** | Đảm bảo Integrity & Authentication cho cả IP header; **không mã hóa** (không tương thích NAT) |
| **ESP (Encapsulating Security Payload)** | Đảm bảo **Confidentiality (mã hóa)** + Integrity + Authentication (phổ biến nhất) |
| **Transport Mode** | Chỉ mã hóa payload IP, giữ nguyên IP header gốc (dùng cho host-to-host) |
| **Tunnel Mode** | Mã hóa toàn bộ gói IP gốc và bọc IP header mới (dùng cho site-to-site VPN gateway) |

> **Lưu ý thi SY0-701:** **ESP** cung cấp mã hóa, còn **AH** chỉ xác thực toàn vẹn. Site-to-site VPN giữa hai tường lửa luôn dùng **IPsec Tunnel Mode với ESP**.`
    },
    {
      heading: 'Phần cứng mật mã (TPM, HSM) và Quản lý khóa (Key Management)',
      body: `Bảo mật mật mã mạnh đến đâu cũng vô nghĩa nếu khóa bị đánh cắp (*Kerckhoffs's Principle*). Phần cứng chuyên dụng giúp bảo vệ khóa khỏi trích xuất.

| Công nghệ | Vị trí & Đặc điểm | Ứng dụng chính |
|---|---|---|
| **TPM (Trusted Platform Module)** | Chip vật lý hàn trên bo mạch chủ máy tính/server | Lưu khóa BitLocker, hỗ trợ **Measured Boot / Secure Boot**, chứng thực phần cứng thiết bị |
| **HSM (Hardware Security Module)** | Thiết bị vật lý độc lập (PCIe card hoặc network appliance) chịu chống xâm nhập vật lý (tamper-resistant) | Lưu Private Key của Root CA, xử lý giao dịch ngân hàng, offload TLS tốc độ cao |
| **KMS (Key Management System)** | Hệ thống tập trung (on-prem hoặc Cloud như AWS KMS, Azure Key Vault) | Tạo, xoay vòng (rotation), lưu trữ, thu hồi và kiểm toán vòng đời khóa |
| **Secure Enclave** | Vùng xử lý cô lập trong SoC/CPU (Apple Secure Enclave, Intel SGX) | Lưu dữ liệu sinh trắc học, khóa thanh toán, xử lý dữ liệu nhạy cảm ngay cả khi OS bị chiếm |

### Khái niệm nâng cao trong SY0-701
- **Key Escrow**: Lưu trữ bản sao khóa mã hóa tại bên thứ ba đáng tin cậy hoặc bộ phận quản trị để phục hồi dữ liệu khi nhân viên nghỉ việc/mất khóa.
- **Tokenization**: Thay thế dữ liệu nhạy cảm (số thẻ tín dụng) bằng một token vô nghĩa; dữ liệu thật lưu trong vault riêng (rất phổ biến trong tuân thủ PCI-DSS).
- **Data Masking**: Che giấu một phần dữ liệu khi hiển thị (ví dụ \`XXXX-XXXX-XXXX-4242\`) hoặc tạo dữ liệu giả cho môi trường test.
- **Blockchain / Public Ledger**: Sổ cái phân tán bất biến dùng chuỗi hash liên kết các block để đảm bảo toàn vẹn và minh bạch.

> **Lưu ý thi SY0-701:** Phân biệt **TPM** (gắn trên từng endpoint/laptop cho BitLocker & Secure Boot) với **HSM** (thiết bị chuyên dụng hiệu năng cao cấp doanh nghiệp cho Root CA và tăng tốc mật mã).`
    },
  ],
  keyCommands: [
    { cmd: 'openssl req -new -newkey rsa:2048 -nodes -keyout srv.key -out srv.csr', desc: 'Tạo Private Key 2048-bit và yêu cầu ký chứng chỉ (CSR)' },
    { cmd: 'openssl x509 -in cert.pem -text -noout', desc: 'Xem chi tiết chứng chỉ X.509 (Issuer, Validity, Subject, SAN)' },
    { cmd: 'openssl s_client -connect example.com:443 -tls1_3', desc: 'Kiểm tra kết nối TLS 1.3, cipher suite và chuỗi chứng chỉ của máy chủ' },
    { cmd: 'openssl enc -aes-256-cbc -pbkdf2 -salt -in data.txt -out data.enc', desc: 'Mã hóa tệp bằng AES-256 với salt và key stretching PBKDF2' },
    { cmd: 'openssl dgst -sha256 -sign priv.pem -out file.sig file.bin', desc: 'Tạo chữ ký số SHA-256 cho tệp bằng Private Key' },
    { cmd: 'openssl ocsp -issuer chain.pem -cert cert.pem -url http://ocsp.ca.com', desc: 'Truy vấn trạng thái thu hồi chứng chỉ qua giao thức OCSP' },
    { cmd: 'gpg --symmetric --cipher-algo AES256 secret.txt', desc: 'Mã hóa tệp bằng GPG sử dụng thuật toán đối xứng AES-256' },
    { cmd: 'manage-bde -status', desc: 'Kiểm tra trạng thái mã hóa ổ đĩa BitLocker (Data at Rest) trên Windows' },
    { cmd: 'show crypto ipsec sa', desc: 'Kiểm tra Security Association và lưu lượng mã hóa IPsec ESP trên Cisco IOS' },
  ],
  quiz: [
    {
      q: 'Một kỹ sư bảo mật cần chọn thuật toán mã hóa bất đối xứng cho hàng nghìn cảm biến IoT có CPU yếu và bộ nhớ hạn chế nhưng vẫn đảm bảo độ mạnh mật mã tương đương RSA 3072-bit. Thuật toán nào phù hợp nhất?',
      options: [
        'AES-256',
        'ECC (Elliptic Curve Cryptography)',
        '3DES',
        'SHA-512',
      ],
      answer: 1,
      explain: 'ECC là thuật toán bất đối xứng cho mức bảo mật tương đương RSA với kích thước khóa nhỏ hơn nhiều (ECC 256-bit ≈ RSA 3072-bit), tối ưu cho thiết bị IoT/mobile.',
    },
    {
      q: 'Cơ chế nào đảm bảo rằng nếu Private Key của máy chủ web bị đánh cắp trong tương lai, kẻ tấn công vẫn không thể giải mã các phiên lưu lượng HTTPS đã bắt giữ trước đó?',
      options: [
        'Key Escrow',
        'Perfect Forward Secrecy (PFS) với ECDHE',
        'OCSP Stapling',
        'Certificate Pinning',
      ],
      answer: 1,
      explain: 'PFS (thực hiện qua DHE hoặc ECDHE) tạo khóa phiên tạm thời (ephemeral) riêng cho mỗi kết nối nên lộ khóa dài hạn không giải mã được dữ liệu quá khứ.',
    },
    {
      q: 'Đội ngũ phát triển ứng dụng web muốn lưu trữ mật khẩu người dùng an toàn trong cơ sở dữ liệu, chống lại cả tấn công Rainbow Table lẫn tấn công brute-force bằng GPU tốc độ cao. Giải pháp nào tốt nhất?',
      options: [
        'Mã hóa mật khẩu bằng AES-256-ECB',
        'Băm mật khẩu bằng SHA-256 không dùng salt',
        'Sử dụng Argon2 hoặc bcrypt kết hợp salt ngẫu nhiên duy nhất cho từng người dùng',
        'Mã hóa mật khẩu bằng Base64 và lưu trên HSM',
      ],
      answer: 2,
      explain: 'Salt ngẫu nhiên chống Rainbow Table; Argon2/bcrypt thực hiện key stretching (tốn thời gian/bộ nhớ) làm chậm mạnh brute-force bằng GPU.',
    },
    {
      q: 'Một doanh nghiệp cần triển khai một chứng chỉ SSL/TLS duy nhất để bảo vệ cho cả ba tên miền `portal.company.vn`, `api.partner.com` và `mail.company.org`. Loại chứng chỉ nào đáp ứng yêu cầu này?',
      options: [
        'Wildcard Certificate',
        'SAN (Subject Alternative Name) Certificate',
        'Self-Signed Certificate',
        'Code Signing Certificate',
      ],
      answer: 1,
      explain: 'Wildcard chỉ áp dụng cho các subdomain cùng một domain gốc (`*.company.vn`). SAN Certificate cho phép liệt kê nhiều tên miền hoàn toàn khác nhau trong một chứng chỉ.',
    },
    {
      q: 'Để giảm độ trễ khi trình duyệt kiểm tra chứng chỉ bị thu hồi và ngăn CA biết người dùng đang truy cập trang web nào, quản trị viên web server nên bật tính năng nào?',
      options: [
        'CRL Distribution Point',
        'OCSP Stapling',
        'Certificate Signing Request',
        'Key Stretching',
      ],
      answer: 1,
      explain: 'OCSP Stapling cho phép chính web server lấy phản hồi OCSP đã ký từ CA và gửi kèm trong TLS handshake, vừa nhanh vừa bảo vệ quyền riêng tư của client.',
    },
    {
      q: 'Thiết bị phần cứng chuyên dụng nào được dùng để lưu trữ Private Key của Root CA doanh nghiệp, chống can thiệp vật lý (tamper-resistant) và tăng tốc xử lý mật mã?',
      options: [
        'TPM (Trusted Platform Module)',
        'HSM (Hardware Security Module)',
        'NGFW',
        'RAID Controller',
      ],
      answer: 1,
      explain: 'HSM là thiết bị chuyên dụng cấp doanh nghiệp để bảo vệ khóa mật mã quan trọng nhất (như Root CA) và xử lý crypto hiệu năng cao; TPM là chip gắn trên từng máy trạm/laptop.',
    },
    {
      q: 'Trong giao thức IPsec, phát biểu nào sau đây đúng khi so sánh AH và ESP? (Chọn 2)',
      options: [
        'ESP cung cấp mã hóa (Confidentiality), còn AH thì không',
        'AH tương thích tốt với NAT hơn ESP',
        'Tunnel Mode mã hóa toàn bộ gói IP gốc và bọc thêm IP header mới',
        'Transport Mode là chuẩn bắt buộc cho kết nối VPN Site-to-Site giữa hai firewall',
        'Cả AH và ESP đều chỉ hoạt động ở tầng Application',
      ],
      answer: [0, 2],
      explain: 'ESP hỗ trợ mã hóa + toàn vẹn, còn AH chỉ xác thực toàn vẹn (và hỏng khi qua NAT vì băm cả IP header). Tunnel Mode bọc toàn bộ gói IP gốc, thường dùng cho Site-to-Site VPN.',
    },
    {
      q: 'Một ngân hàng thay thế số thẻ tín dụng 16 chữ số trong hệ thống phân tích dữ liệu bằng một chuỗi định danh ngẫu nhiên không có giá trị toán học liên hệ với số thẻ thật, còn bảng ánh xạ lưu trong một vault bảo mật riêng. Kỹ thuật này là gì?',
      options: [
        'Hashing',
        'Tokenization',
        'Steganography',
        'Obfuscation',
      ],
      answer: 1,
      explain: 'Tokenization thay thế dữ liệu nhạy cảm bằng token vô nghĩa và lưu ánh xạ trong token vault, giúp giảm phạm vi tuân thủ PCI-DSS.',
    },
    {
      q: 'Chế độ mã hóa khối nào của AES vừa cung cấp tính bảo mật (Confidentiality) vừa cung cấp tính toàn vẹn xác thực (AEAD) và được ưu tiên trong TLS 1.3?',
      options: [
        'AES-ECB',
        'AES-CBC',
        'AES-GCM',
        'AES-OFB',
      ],
      answer: 2,
      explain: 'AES-GCM (Galois/Counter Mode) là chế độ AEAD, cung cấp đồng thời mã hóa và xác thực toàn vẹn dữ liệu với tốc độ cao.',
    },
    {
      q: 'Một công ty yêu cầu mọi laptop cấp cho nhân viên phải kích hoạt mã hóa toàn bộ ổ đĩa (BitLocker) và tự động mở khóa khi phần cứng không bị thay đổi. Con chip nào trên bo mạch chủ hỗ trợ lưu khóa mã hóa và kiểm tra trạng thái khởi động này?',
      options: [
        'HSM',
        'TPM',
        'NIC',
        'BMC',
      ],
      answer: 1,
      explain: 'TPM (Trusted Platform Module) tích hợp trên mainboard lưu trữ khóa BitLocker và thực hiện Measured Boot để đảm bảo chuỗi khởi động không bị chỉnh sửa.',
    },
  ],
};
