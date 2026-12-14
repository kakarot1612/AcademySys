export default {
  id: 'encor-architecture',
  exam: 'ENCOR',
  domain: 'Architecture',
  title: 'Kiến trúc mạng doanh nghiệp',
  summary: 'Thiết kế 2-tier/3-tier, collapsed core, SD-Access, SD-WAN, on-prem vs cloud, mô hình QoS và cơ chế chuyển mạch CEF.',
  order: 1,
  sections: [
    {
      heading: 'Mô hình phân cấp: 3-tier, 2-tier (collapsed core)',
      body: `Thiết kế phân cấp (hierarchical design) chia mạng campus thành các lớp có chức năng rõ ràng, giúp **mở rộng (scalability)**, **dự phòng (resiliency)**, và **dễ vận hành**.

| Lớp | Chức năng chính | Đặc điểm |
|---|---|---|
| **Access** | Kết nối end-user, AP, IP phone | PoE, port security, 802.1X, QoS trust/marking, VLAN, STP edge (PortFast, BPDU Guard) |
| **Distribution** | Tổng hợp access, ranh giới L2/L3 | Routing, summarization, policy (ACL), FHRP (HSRP/VRRP/GLBP), STP root |
| **Core** | Backbone tốc độ cao nối các khối distribution | Chuyển mạch L3 nhanh, ít policy, dự phòng cao, hội tụ nhanh |

**2-tier / Collapsed core**: gộp core và distribution thành một lớp. Phù hợp campus nhỏ/vừa (một tòa nhà) khi số khối distribution ít. Khi có từ **3 khối distribution trở lên** hoặc nhiều tòa nhà, nên tách core riêng để tránh full-mesh giữa các distribution (số link n(n-1)/2).

**Thiết kế Access – Distribution:**
- **Layer 2 access (loop-free / looped)**: ranh giới L3 ở distribution, cần STP và FHRP. Nên giới hạn VLAN trong một access switch (không span VLAN) để tránh loop.
- **Routed access (Layer 3 access)**: routing chạy tới access switch (OSPF/EIGRP), không cần STP giữa access–distribution, không cần FHRP, hội tụ nhanh, tận dụng ECMP. Nhược điểm: VLAN không thể span nhiều access switch.
- **Simplified campus (StackWise Virtual / VSS)**: hai switch distribution hoạt động như một switch logic, dùng **Multichassis EtherChannel (MEC)**, loại bỏ STP blocking và FHRP.

> **Lưu ý thi:** Câu hỏi thường hỏi "lớp nào thực hiện FHRP/summarization/policy" → **Distribution**. "Lớp nào cung cấp PoE/port security" → **Access**. Core nên **tránh** policy phức tạp.`
    },
    {
      heading: 'SD-Access (Fabric) và SD-WAN',
      body: `### Cisco SD-Access (Software-Defined Access)
Fabric campus do **Catalyst Center (DNA Center)** quản lý, dùng **ISE** cho policy.

| Thành phần | Vai trò |
|---|---|
| **Control plane** | **LISP** – Map Server/Map Resolver (MS/MR), lưu ánh xạ EID → RLOC |
| **Data plane** | **VXLAN** (VXLAN-GPO), đóng gói L2/L3 overlay qua underlay |
| **Policy plane** | **Cisco TrustSec** – Scalable Group Tag (SGT) mang trong header VXLAN |
| **Management plane** | Catalyst Center (DNA Center) |

**Vai trò node trong fabric:**
- **Control plane node**: chạy LISP MS/MR.
- **Fabric border node**: kết nối fabric với mạng bên ngoài (internal border, external/default border).
- **Fabric edge node**: tương đương access switch, kết nối endpoint, thực hiện xác thực và gắn SGT; là anycast gateway.
- **Fabric WLC / Fabric AP**: wireless tích hợp vào fabric (AP đóng gói VXLAN tới edge).
- **Intermediate node**: thiết bị underlay thuần IP, không biết fabric.

**Underlay**: mạng IP L3 (thường IS-IS do **LAN Automation** dựng). **Overlay**: các virtual network (VN = VRF) chạy trên underlay.

### Cisco SD-WAN (Viptela)
| Thành phần | Plane | Vai trò |
|---|---|---|
| **vManage** (SD-WAN Manager) | Management | GUI/API cấu hình, giám sát tập trung |
| **vSmart** (SD-WAN Controller) | Control | Phân phối route & policy qua **OMP** (Overlay Management Protocol) |
| **vBond** (SD-WAN Validator) | Orchestration | Xác thực ban đầu, hỗ trợ NAT traversal, giới thiệu controller |
| **vEdge / cEdge** (WAN Edge) | Data | Router tại site, dựng tunnel **IPsec** giữa các site |

- Cơ chế **BFD** chạy trên tunnel để đo loss/latency/jitter phục vụ **Application-Aware Routing**.
- Hỗ trợ đa transport: MPLS, Internet, LTE (transport-independent). **TLOC** = transport locator (system IP + color + encapsulation).

> **Lưu ý thi:** vBond là thành phần **duy nhất cần địa chỉ public / reachable** để thiết bị khác tìm thấy, và là thành phần thực hiện **orchestration**. OMP chạy giữa vSmart và WAN Edge (qua DTLS/TLS).`
    },
    {
      heading: 'On-premises vs Cloud deployment',
      body: `| Mô hình | Mô tả | Ưu điểm | Nhược điểm |
|---|---|---|---|
| **On-premises** | Hạ tầng đặt tại doanh nghiệp | Kiểm soát hoàn toàn, dữ liệu tại chỗ, tuân thủ | CAPEX cao, tự vận hành, mở rộng chậm |
| **Public cloud** | AWS, Azure, GCP | OPEX, co giãn nhanh, trả theo dùng | Phụ thuộc Internet/provider, vấn đề bảo mật/tuân thủ |
| **Private cloud** | Cloud riêng cho một tổ chức | Kiểm soát + tự phục vụ | Chi phí cao |
| **Hybrid cloud** | Kết hợp private/on-prem và public | Linh hoạt, cloud bursting | Phức tạp tích hợp |
| **Multicloud** | Nhiều public cloud | Tránh vendor lock-in | Quản lý phức tạp |

**Mô hình dịch vụ (NIST):**
- **IaaS**: provider cấp compute/storage/network; khách quản lý OS trở lên.
- **PaaS**: provider quản lý cả OS, runtime; khách chỉ quản lý ứng dụng & dữ liệu.
- **SaaS**: ứng dụng hoàn chỉnh (Webex, Office 365).

Các đặc điểm cloud theo NIST: on-demand self-service, broad network access, resource pooling, rapid elasticity, measured service.

> **Lưu ý thi:** Câu hỏi so sánh thường xoay quanh **chi phí (CAPEX vs OPEX)**, **khả năng mở rộng**, và **kiểm soát/bảo mật dữ liệu**.`
    },
    {
      heading: 'Mô hình QoS',
      body: `### Ba mô hình QoS
| Mô hình | Cách hoạt động | Ghi chú |
|---|---|---|
| **Best Effort** | Không phân biệt traffic, FIFO | Mặc định, không đảm bảo |
| **IntServ** | Dự trữ tài nguyên end-to-end bằng **RSVP** cho từng flow | Đảm bảo cứng nhưng khó mở rộng (state per-flow) |
| **DiffServ** | Phân loại & đánh dấu (DSCP) tại biên, mỗi hop xử lý theo **PHB** | Mở rộng tốt, phổ biến nhất |

### Các công cụ QoS
- **Classification & Marking**: L2 **CoS** (3 bit PCP trong 802.1Q), L3 **IP Precedence** (3 bit) / **DSCP** (6 bit trong ToS byte). NBAR2 để nhận diện ứng dụng.
- **Policing**: cắt/đánh dấu lại traffic vượt rate (không buffer, có thể áp inbound/outbound), tạo **TCP sawtooth**.
- **Shaping**: buffer traffic vượt rate, làm mượt (chỉ **outbound**), thêm delay.
- **Queuing / Congestion management**: **CBWFQ** (bảo đảm băng thông theo class), **LLQ** (= CBWFQ + priority queue cho voice/video).
- **Congestion avoidance**: **WRED** drop ngẫu nhiên gói thấp ưu tiên trước khi queue đầy, tránh TCP global synchronization.

### Giá trị DSCP quan trọng
| PHB | DSCP | Giá trị thập phân | Dùng cho |
|---|---|---|---|
| **EF** | 101110 | 46 | Voice |
| **AF41** | 100010 | 34 | Interactive video |
| **AF31** | 011010 | 26 | Call signaling (cũ) / mission-critical |
| **CS3** | 011000 | 24 | Call signaling |
| **CS6** | 110000 | 48 | Network control (routing) |
| **Default (BE)** | 000000 | 0 | Best effort |

AFxy: x = class (1–4), y = drop probability (1 thấp – 3 cao). Công thức: DSCP = 8x + 2y.

Ngưỡng khuyến nghị voice: one-way delay ≤ **150 ms**, jitter ≤ **30 ms**, loss ≤ **1%**.

\`\`\`
class-map match-any VOICE
 match dscp ef
policy-map WAN-EDGE
 class VOICE
  priority percent 20
 class class-default
  fair-queue
interface GigabitEthernet0/1
 service-policy output WAN-EDGE
\`\`\`

> **Lưu ý thi:** Policer **drop/remark**, shaper **delay (buffer)**. LLQ dùng lệnh \`priority\`; CBWFQ dùng \`bandwidth\`.`
    },
    {
      heading: 'Cơ chế chuyển mạch: Process switching, Fast switching, CEF',
      body: `| Cơ chế | Cách hoạt động | Hiệu năng |
|---|---|---|
| **Process switching** | CPU xử lý từng gói, tra RIB cho mọi gói | Chậm nhất |
| **Fast switching** | Gói đầu tiên process-switched, kết quả lưu **route cache** cho các gói sau | Nhanh hơn, cache có thể bị invalidate |
| **CEF (Cisco Express Forwarding)** | Tính trước **FIB** và **adjacency table** từ RIB và ARP | Nhanh nhất, mặc định |

**CEF gồm 2 bảng:**
- **FIB (Forwarding Information Base)**: bản sao tối ưu của RIB, chứa prefix và next-hop đã được recursive-resolve.
- **Adjacency table**: thông tin L2 rewrite (MAC header) cho next-hop, lấy từ ARP/neighbor discovery.

Trên switch đa lớp (Catalyst), FIB/adjacency được lập trình vào phần cứng **TCAM** → chuyển mạch tốc độ dây (hardware switching). **Centralized forwarding** (trên supervisor) vs **Distributed forwarding** (trên linecard, dCEF).

**TCAM vs CAM:**
- **CAM**: tra cứu khớp chính xác (exact match) – bảng MAC address (0 và 1).
- **TCAM**: 3 trạng thái (0, 1, X "don't care") – dùng cho ACL, QoS, longest-prefix match.

**Control plane vs Data plane vs Management plane**: control plane xây dựng bảng (routing protocol, STP, ARP); data plane chuyển tiếp gói (CEF); management plane quản trị (SSH, SNMP).

\`\`\`
show ip cef
show ip cef 10.1.1.0 255.255.255.0 detail
show adjacency detail
show ip cef exact-route 10.1.1.1 10.2.2.2
\`\`\`

> **Lưu ý thi:** Gói cần xử lý đặc biệt (glean, punt, TTL hết hạn, IP options) sẽ bị **punt** lên CPU. Adjacency đặc biệt: **null**, **glean** (chưa có ARP), **punt**, **discard**, **drop**.`
    },
    {
      heading: 'High availability: Redundancy, SSO/NSF, StackWise',
      body: `- **SSO (Stateful Switchover)**: hai supervisor/route processor đồng bộ trạng thái; khi active hỏng, standby tiếp quản mà không mất trạng thái L2.
- **NSF (Nonstop Forwarding)**: tiếp tục forward theo FIB cũ trong lúc control plane khởi động lại; cần neighbor **NSF-aware** (graceful restart) để không reset adjacency.
- **SSO + NSF** kết hợp giúp switchover gần như không mất gói.
- **StackWise / StackWise Virtual**: nhiều switch vật lý thành một switch logic, một control plane; MEC đến thiết bị khác.
- **FHRP**: HSRP/VRRP/GLBP cung cấp gateway dự phòng.

\`\`\`
redundancy
 mode sso
router ospf 1
 nsf
\`\`\`

> **Lưu ý thi:** NSF cần hệ thống có **SSO**; neighbor chỉ cần **NSF-aware**, không cần NSF-capable.`
    }
  ],
  keyCommands: [
    { cmd: 'show ip cef', desc: 'Xem bảng FIB của CEF' },
    { cmd: 'show ip cef <prefix> detail', desc: 'Chi tiết entry CEF cho một prefix' },
    { cmd: 'show adjacency detail', desc: 'Xem bảng adjacency (L2 rewrite)' },
    { cmd: 'show ip cef exact-route <src> <dst>', desc: 'Xem đường đi chính xác khi load-share' },
    { cmd: 'ip cef', desc: 'Bật CEF (mặc định đã bật)' },
    { cmd: 'show platform hardware fed switch active fwd-asic resource tcam utilization', desc: 'Xem mức dùng TCAM trên Catalyst 9000' },
    { cmd: 'class-map / policy-map / service-policy', desc: 'Cấu hình MQC QoS' },
    { cmd: 'priority percent <n>', desc: 'Tạo LLQ (priority queue) trong policy-map' },
    { cmd: 'bandwidth percent <n>', desc: 'Bảo đảm băng thông CBWFQ cho class' },
    { cmd: 'show policy-map interface <if>', desc: 'Xem thống kê QoS trên interface' },
    { cmd: 'redundancy / mode sso', desc: 'Bật Stateful Switchover' },
    { cmd: 'show redundancy', desc: 'Xem trạng thái dự phòng supervisor' }
  ],
  quiz: [
    { q: 'Trong thiết kế campus 3-tier, lớp nào thường là ranh giới L2/L3 và chạy FHRP?', options: ['Access', 'Distribution', 'Core', 'Data center'], answer: 1, explain: 'Distribution tổng hợp các access switch, là ranh giới L2/L3, thực hiện routing policy, summarization và FHRP.' },
    { q: 'Thiết kế collapsed core phù hợp nhất trong trường hợp nào?', options: ['Campus lớn nhiều tòa nhà', 'Campus nhỏ/vừa với ít khối distribution', 'Data center spine-leaf', 'Mạng WAN đa site'], answer: 1, explain: 'Collapsed core gộp core và distribution, phù hợp mạng nhỏ đến vừa để giảm chi phí.' },
    { q: 'Trong SD-Access, giao thức nào được dùng cho control plane?', options: ['VXLAN', 'LISP', 'OMP', 'IS-IS'], answer: 1, explain: 'LISP (Map Server/Map Resolver) là control plane; VXLAN là data plane; TrustSec là policy plane.' },
    { q: 'Thành phần SD-WAN nào chịu trách nhiệm orchestration và xác thực ban đầu cho WAN Edge?', options: ['vManage', 'vSmart', 'vBond', 'cEdge'], answer: 2, explain: 'vBond (Validator) thực hiện orchestration, xác thực và hỗ trợ NAT traversal.' },
    { q: 'Giao thức nào vSmart dùng để phân phối route và policy tới WAN Edge?', options: ['BGP', 'OMP', 'BFD', 'LISP'], answer: 1, explain: 'Overlay Management Protocol (OMP) chạy giữa vSmart và WAN Edge.' },
    { q: 'Giá trị DSCP khuyến nghị cho lưu lượng voice là gì?', options: ['AF41 (34)', 'CS3 (24)', 'EF (46)', 'CS6 (48)'], answer: 2, explain: 'Voice bearer được đánh dấu EF = DSCP 46.' },
    { q: 'Hai phát biểu nào đúng về shaping so với policing? (Chọn 2)', options: ['Shaping buffer gói vượt rate', 'Shaping có thể áp dụng inbound', 'Policing drop hoặc remark gói vượt rate', 'Policing thêm delay do hàng đợi'], answer: [0, 2], explain: 'Shaping buffer (thêm delay, chỉ outbound); policing drop/remark ngay, không buffer.' },
    { q: 'Mô hình QoS nào dùng RSVP để dự trữ tài nguyên end-to-end?', options: ['Best Effort', 'DiffServ', 'IntServ', 'LLQ'], answer: 2, explain: 'IntServ dùng RSVP để signal và giữ tài nguyên per-flow.' },
    { q: 'CEF sử dụng hai bảng nào để chuyển tiếp gói? (Chọn 2)', options: ['FIB', 'Route cache', 'Adjacency table', 'Topology table'], answer: [0, 2], explain: 'CEF dùng FIB (prefix/next-hop) và adjacency table (L2 rewrite). Route cache thuộc fast switching.' },
    { q: 'Bộ nhớ nào hỗ trợ trạng thái "don\'t care" và được dùng cho ACL, QoS lookup?', options: ['CAM', 'TCAM', 'NVRAM', 'DRAM'], answer: 1, explain: 'TCAM có 3 trạng thái 0/1/X, phù hợp longest-prefix match và ACL.' },
    { q: 'Lợi ích chính của routed access design là gì?', options: ['VLAN có thể span nhiều access switch', 'Không cần STP/FHRP giữa access và distribution, hội tụ nhanh', 'Giảm số địa chỉ IP cần dùng', 'Không cần routing protocol'], answer: 1, explain: 'Routed access đẩy L3 xuống access, loại bỏ STP blocking và FHRP, hội tụ nhờ routing protocol và ECMP.' },
    { q: 'NSF yêu cầu điều gì ở router lân cận để không reset adjacency khi switchover?', options: ['Neighbor phải NSF-aware', 'Neighbor phải chạy SSO', 'Neighbor phải cùng model', 'Neighbor phải dùng static route'], answer: 0, explain: 'Router lân cận chỉ cần NSF-aware (hỗ trợ graceful restart) để giữ route trong lúc control plane khởi động lại.' }
  ]
};
