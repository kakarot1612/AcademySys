export default {
  id: 'enarsi-dmvpn',
  exam: 'ENARSI',
  domain: 'VPN Technologies',
  title: 'DMVPN (mGRE, NHRP, Phase 1/2/3 & IPsec)',
  summary: 'Kiến trúc DMVPN với mGRE, NHRP, phân biệt Phase 1/2/3, bảo vệ tunnel bằng IPsec profile, định tuyến EIGRP/OSPF/BGP qua DMVPN và checklist troubleshooting.',
  order: 7,
  sections: [
    {
      heading: 'Kiến trúc DMVPN: mGRE & NHRP',
      body: `**DMVPN (Dynamic Multipoint VPN)** cho phép xây dựng mạng VPN hub-and-spoke và spoke-to-spoke **động** mà không phải cấu hình thủ công hàng trăm tunnel point-to-point trên Hub.

Bốn thành phần cốt lõi:
1. **mGRE (Multipoint GRE)**: một interface \`Tunnel0\` duy nhất trên Hub (và trên Spoke ở Phase 2/3) có thể kết nối đồng thời tới nhiều peer (\`tunnel mode gre multipoint\`).
2. **NHRP (Next Hop Resolution Protocol)**: giao thức phân giải địa chỉ **Tunnel IP (overlay)** sang **NBMA public IP (underlay)** — tương tự ARP cho mạng NBMA. Hub đóng vai trò **NHS (Next Hop Server)**, Spoke là **NHC (Next Hop Client)** đăng ký động với NHS.
3. **IPsec**: bảo mật (mã hoá & xác thực) các gói GRE bằng **IPsec Profile** gắn trực tiếp lên tunnel (\`tunnel protection ipsec profile <NAME>\`).
4. **Dynamic Routing** (EIGRP, OSPF, BGP): trao đổi route LAN giữa Hub và các Spoke.

\`\`\`
! --- HUB (NHS) ---
interface Tunnel0
 ip address 172.16.0.1 255.255.255.0
 ip mtu 1400
 ip tcp adjust-mss 1360
 ip nhrp network-id 100
 ip nhrp map multicast dynamic
 tunnel source GigabitEthernet0/0
 tunnel mode gre multipoint
 tunnel key 100
 tunnel protection ipsec profile DMVPN-PROF
!
! --- SPOKE (NHC) ---
interface Tunnel0
 ip address 172.16.0.2 255.255.255.0
 ip mtu 1400
 ip tcp adjust-mss 1360
 ip nhrp network-id 100
 ip nhrp nhs 172.16.0.1
 ip nhrp map 172.16.0.1 203.0.113.1
 ip nhrp map multicast 203.0.113.1
 tunnel source GigabitEthernet0/0
 tunnel mode gre multipoint
 tunnel key 100
 tunnel protection ipsec profile DMVPN-PROF
\`\`\`

> **Lưu ý thi:**
> - \`ip nhrp network-id\` chỉ có ý nghĩa **cục bộ** (bật NHRP trên interface, không bắt buộc phải khớp giữa Hub và Spoke — nhưng nên đặt giống nhau).
> - \`tunnel key\` **BẮT BUỘC phải khớp** giữa Hub và Spoke (nếu không khớp, gói GRE bị drop!).
> - \`ip nhrp authentication\` **BẮT BUỘC phải khớp** (tối đa 8 ký tự!).
> - \`ip nhrp map multicast dynamic\` trên Hub là bắt buộc để Hub gửi gói Hello multicast (OSPF/EIGRP) tới các Spoke đã đăng ký.`,
    },
    {
      heading: 'So sánh DMVPN Phase 1, Phase 2 và Phase 3',
      body: `| Đặc điểm | Phase 1 | Phase 2 | Phase 3 |
|---|---|---|---|
| **Tunnel trên Hub** | mGRE | mGRE | mGRE |
| **Tunnel trên Spoke** | **Point-to-Point GRE** (\`tunnel destination <Hub-NBMA>\`) | **mGRE** (\`tunnel mode gre multipoint\`) | **mGRE** (\`tunnel mode gre multipoint\`) |
| **Traffic Spoke-to-Spoke** | **Luôn đi qua Hub** (không có tunnel trực tiếp) | **Trực tiếp Spoke-to-Spoke** (sau khi phân giải NHRP) | **Trực tiếp Spoke-to-Spoke** (kích hoạt bởi NHRP Redirect) |
| **Next-hop của route trên Spoke** | Hub Tunnel IP | **Giữ nguyên Spoke kia làm next-hop** (\`no ip next-hop-self\`) | Hub Tunnel IP (CEF được ghi đè động bởi **NHRP Shortcut**) |
| **Summarization / Default route từ Hub** | Hỗ trợ tốt | **Không hỗ trợ** (vì Spoke cần biết next-hop cụ thể của Spoke đích!) | **Hỗ trợ tốt** (kể cả gửi mỗi default route từ Hub) |
| **Lệnh đặc trưng** | Không cần redirect/shortcut | Tắt next-hop-self trên Hub | Hub: \`ip nhrp redirect\` ; Spoke: \`ip nhrp shortcut\` |

**Cơ chế hoạt động Phase 3 (rất hay hỏi trong đề ENARSI):**
1. Ban đầu Spoke 1 gửi gói tới LAN của Spoke 2 qua Hub (vì route chỉ tới Hub).
2. Hub thấy gói đi vào và đi ra trên cùng \`Tunnel0\` → gửi bản tin **NHRP Redirect** cho Spoke 1.
3. Spoke 1 gửi **NHRP Resolution Request** tới Hub (chuyển tiếp tới Spoke 2).
4. Spoke 2 trả lời trực tiếp bằng **NHRP Resolution Reply** chứa NBMA IP của Spoke 2.
5. Spoke 1 cài đặt entry **NHRP Shortcut** (flag \`H\` trong RIB/CEF) trỏ thẳng sang Spoke 2 → các gói sau đi **trực tiếp Spoke-to-Spoke**!`,
    },
    {
      heading: 'IPsec Profile cho DMVPN & MTU / MSS',
      body: `DMVPN dùng **IPsec Profile** (không dùng crypto map truyền thống) với **Transport mode** khuyến nghị (vì GRE đã bọc IP header mới rồi; dùng Tunnel mode sẽ tốn thêm 20 byte IP header thừa).

\`\`\`
crypto isakmp policy 10
 encr aes 256
 hash sha256
 authentication pre-share
 group 14
!
crypto isakmp key C1sc0DMVPN address 0.0.0.0
!
crypto ipsec transform-set TS-DMVPN esp-aes 256 esp-sha256-hmac
 mode transport
!
crypto ipsec profile DMVPN-PROF
 set transform-set TS-DMVPN
!
interface Tunnel0
 tunnel protection ipsec profile DMVPN-PROF
\`\`\`

- Có thể dùng **IKEv2** (\`crypto ikev2 proposal / policy / keyring / profile\`) gắn vào \`crypto ipsec profile\` bằng lệnh \`set ikev2-profile <NAME>\`.
- **MTU & TCP MSS**: GRE (24 byte) + IPsec ESP (~50–60 byte) làm tăng kích thước gói. Nếu không chỉnh \`ip mtu 1400\` và \`ip tcp adjust-mss 1360\` trên \`Tunnel0\`, gói lớn sẽ bị phân mảnh (fragmentation) hoặc bị drop nếu bật DF-bit (gây lỗi OSPF ExStart/Exchange hoặc ứng dụng TCP treo).`,
    },
    {
      heading: 'Định tuyến qua DMVPN (EIGRP, OSPF, BGP)',
      body: `Mỗi giao thức định tuyến cần tinh chỉnh riêng theo từng Phase của DMVPN:

### 1. EIGRP trên DMVPN
- **Split-horizon**: **Tắt trên Hub** (\`no ip split-horizon eigrp 100\`) trong Phase 1/2/3 (trừ khi Hub chỉ gửi summary/default route).
- **Next-hop-self**:
  - **Phase 2**: bắt buộc **tắt trên Hub** (\`no ip next-hop-self eigrp 100\`) để Spoke giữ nguyên Tunnel IP của Spoke kia làm next-hop.
  - **Phase 3**: **giữ mặc định** (bật next-hop-self), Hub có thể tổng hợp route hoặc gửi default route.

### 2. OSPF trên DMVPN
| Network Type | Hành vi Next-Hop | Phù hợp Phase |
|---|---|---|
| **Point-to-Multipoint** | Đổi next-hop sang Hub, không bầu DR/BDR | **Phase 1 & Phase 3** |
| **Broadcast** | **Giữ nguyên next-hop là Spoke gốc**, có bầu DR/BDR (**Hub phải là DR**, đặt \`ip ospf priority 0\` trên tất cả Spoke!) | **Phase 2** (và Phase 3) |
| **Point-to-Point** (mặc định trên Tunnel!) | Chỉ hỗ trợ **1 neighbor** → **HỎNG** trên mGRE Hub! | **KHÔNG DÙNG** trên Hub mGRE |

> **Lưu ý thi:** Mặc định interface Tunnel trên IOS có OSPF network type là **POINT_TO_POINT**! Nếu quên đổi sang \`broadcast\` hoặc \`point-to-multipoint\`, Hub chỉ lên được tối đa 1 Spoke hoặc neighbor liên tục flap!

### 3. BGP trên DMVPN
- Dùng **BGP Dynamic Neighbors** trên Hub (\`bgp listen range 172.16.0.0/24 peer-group SPOKES\`) để không phải khai báo từng Spoke.
- Với **iBGP**: Hub làm **Route Reflector** (\`neighbor SPOKES route-reflector-client\`). Trong Phase 2/3, iBGP giữ nguyên next-hop của Spoke kia (không đặt \`next-hop-self\` ở Phase 2).
- Với **eBGP**: Hub cần \`neighbor SPOKES next-hop-unchanged\` nếu muốn chạy Phase 2.`,
    },
    {
      heading: 'Troubleshooting checklist',
      body: `| Triệu chứng | Nguyên nhân thường gặp | Lệnh kiểm tra |
|---|---|---|
| Spoke không đăng ký được NHRP với Hub | Sai NBMA IP trong \`ip nhrp map\`, sai \`ip nhrp nhs\`, sai \`ip nhrp authentication\`, sai \`tunnel key\`, ACL chặn GRE (proto 47) hoặc UDP 500/4500 | \`show dmvpn\`, \`show ip nhrp\`, \`debug nhrp\` |
| Tunnel UP nhưng \`show dmvpn\` thấy State = \`IKE\` hoặc \`NHRP\` | IPsec Phase 1 (IKE) hoặc Phase 2 (IPsec SA) fail: sai pre-shared key, lệch proposal/transform-set, NAT-T bị chặn | \`show crypto isakmp sa\`, \`show crypto ipsec sa\`, \`debug crypto isakmp\` |
| NHRP đăng ký OK nhưng EIGRP/OSPF không lên neighbor | Thiếu \`ip nhrp map multicast dynamic\` (Hub) hoặc \`ip nhrp map multicast <Hub-NBMA>\` (Spoke); OSPF để mặc định \`point-to-point\` | \`show ip nhrp multicast\`, \`show ip ospf interface Tunnel0\` |
| Spoke 1 không thấy LAN của Spoke 2 (EIGRP) | Hub quên tắt split-horizon (\`no ip split-horizon eigrp\`) | \`show ip eigrp interfaces detail Tunnel0\` |
| Phase 2: traffic Spoke-to-Spoke vẫn đi vòng qua Hub | Hub quên \`no ip next-hop-self eigrp\` (hoặc OSPF dùng \`point-to-multipoint\` thay vì \`broadcast\`, hoặc Spoke cấu hình P2P GRE thay vì mGRE) | \`show ip route\` trên Spoke (xem next-hop là Hub hay Spoke kia), \`show dmvpn\` |
| Phase 3: traffic Spoke-to-Spoke không tạo shortcut | Thiếu \`ip nhrp redirect\` trên Hub hoặc \`ip nhrp shortcut\` trên Spoke | \`show ip nhrp shortcut\`, \`show ip cef <dest>\`, \`show dmvpn\` |
| OSPF neighbor kẹt ở ExStart hoặc TCP tải chậm/treo | Chưa giảm \`ip mtu 1400\` và \`ip tcp adjust-mss 1360\` trên Tunnel0 | \`show interface Tunnel0\`, \`ping <ip> size 1400 df-bit\` |
| Tunnel bị flap liên tục (recursive routing) | Router học được đường tới **NBMA public IP** của Hub thông qua chính **Tunnel0**! | Log \`%TUN-5-RECURDOWN\`, \`show ip route <Hub-NBMA-IP>\` |`,
    },
  ],
  keyCommands: [
    { cmd: 'show dmvpn [detail]', desc: 'Lệnh quan trọng nhất: xem NBMA IP, Tunnel IP, trạng thái (UP/IKE/NHRP) và loại kết nối (S/D)' },
    { cmd: 'show ip nhrp [detail]', desc: 'Xem bảng ánh xạ Tunnel IP ↔ NBMA IP, cờ dynamic/static, thời gian hết hạn' },
    { cmd: 'show ip nhrp nhs', desc: 'Kiểm tra trạng thái đăng ký của Spoke với Next Hop Server (Hub)' },
    { cmd: 'show ip nhrp shortcut', desc: 'Xem các NHRP shortcut đã tạo trong DMVPN Phase 3' },
    { cmd: 'show ip nhrp multicast', desc: 'Kiểm tra danh sách NBMA nhận gói multicast (Hello EIGRP/OSPF)' },
    { cmd: 'show crypto isakmp sa', desc: 'Kiểm tra IPsec IKEv1 Phase 1 (QM_IDLE là thành công)' },
    { cmd: 'show crypto ikev2 sa', desc: 'Kiểm tra IPsec IKEv2 SA (READY là thành công)' },
    { cmd: 'show crypto ipsec sa', desc: 'Kiểm tra bộ đếm gói mã hoá/giải mã (encaps/decaps) của IPsec Phase 2' },
    { cmd: 'ip nhrp redirect / ip nhrp shortcut', desc: 'Kích hoạt DMVPN Phase 3 (redirect trên Hub, shortcut trên Spoke)' },
    { cmd: 'clear dmvpn session peer <nbma-ip>', desc: 'Reset một phiên DMVPN/NHRP cụ thể khi troubleshoot' },
  ],
  quiz: [
    {
      q: 'Trong DMVPN Phase 3, hai lệnh NHRP nào bắt buộc phải cấu hình lần lượt trên Hub và Spoke để tạo tunnel trực tiếp Spoke-to-Spoke?',
      options: ['Hub: ip nhrp shortcut ; Spoke: ip nhrp redirect', 'Hub: ip nhrp redirect ; Spoke: ip nhrp shortcut', 'Cả Hub và Spoke: ip nhrp redirect', 'Hub: no ip next-hop-self ; Spoke: ip nhrp shortcut'],
      answer: 1,
      explain: 'Hub dùng "ip nhrp redirect" để thông báo có đường đi tối ưu hơn; Spoke dùng "ip nhrp shortcut" để kích hoạt phân giải NHRP và ghi đè CEF.',
    },
    {
      q: 'Kỹ sư triển khai OSPF trên DMVPN Hub (Tunnel0 chạy mGRE) với 5 Spoke nhưng không chỉnh OSPF network type. Hiện tượng nào xảy ra?',
      options: ['Tất cả 5 Spoke lên Full bình thường', 'Tunnel mặc định dùng OSPF point-to-point nên Hub không thể duy trì neighbor ổn định với nhiều Spoke (flap hoặc chỉ lên 1 Spoke)', 'OSPF tự chuyển sang broadcast', 'NHRP tự động tắt'],
      answer: 1,
      explain: 'Interface Tunnel mặc định có OSPF network type là POINT_TO_POINT (chỉ 1 neighbor). Trên DMVPN phải đổi sang broadcast hoặc point-to-multipoint.',
    },
    {
      q: 'Spoke đăng ký NHRP thành công với Hub (show dmvpn thấy UP), ping Tunnel IP của Hub thành công, nhưng EIGRP không lên neighbor. Nguyên nhân khả dĩ nhất?',
      options: ['Sai tunnel key', 'Thiếu "ip nhrp map multicast dynamic" trên Hub hoặc "ip nhrp map multicast <Hub-NBMA>" trên Spoke', 'Thiếu ip nhrp redirect', 'Sai ip nhrp network-id'],
      answer: 1,
      explain: 'Ping là unicast nên đi được ngay khi có mapping NHRP; còn EIGRP Hello là multicast 224.0.0.10 nên bắt buộc phải có cấu hình nhrp map multicast.',
    },
    {
      q: 'Tại sao DMVPN Phase 2 KHÔNG hỗ trợ summarization hay chỉ gửi default route từ Hub xuống Spoke?',
      options: ['Vì Phase 2 dùng P2P GRE', 'Vì Spoke cần biết next-hop cụ thể (Tunnel IP của Spoke đích) trong bảng định tuyến để tự gửi NHRP Resolution Request', 'Vì IPsec không mã hoá summary route', 'Vì NHRP không chạy trên Phase 2'],
      answer: 1,
      explain: 'Ở Phase 2, Spoke tra RIB thấy next-hop là Tunnel IP của Spoke kia rồi mới hỏi NHRP. Nếu Hub summarize thì next-hop bị đổi thành Hub → mất Spoke-to-Spoke.',
    },
    {
      q: 'Log trên Spoke báo "%TUN-5-RECURDOWN: Tunnel0 temporarily disabled due to recursive routing". Nguyên nhân?',
      options: ['MTU trên Tunnel0 quá nhỏ', 'Spoke học được route tới địa chỉ NBMA (underlay) của Hub thông qua chính interface Tunnel0', 'Trùng ip nhrp network-id', 'IPsec SA hết hạn'],
      answer: 1,
      explain: 'Recursive routing xảy ra khi giao thức định tuyến bên trong tunnel quảng bá luôn subnet underlay (NBMA) với AD/metric tốt hơn đường gốc → tunnel tự đóng gói chính nó và bị shutdown.',
    },
    {
      q: 'Những tham số nào BẮT BUỘC phải khớp giữa Hub và Spoke trong DMVPN? (Chọn 2)',
      options: ['ip nhrp network-id', 'tunnel key', 'ip nhrp authentication', 'Tunnel interface number (ví dụ cùng là Tunnel0)'],
      answer: [1, 2],
      explain: 'tunnel key và ip nhrp authentication bắt buộc khớp. ip nhrp network-id và số hiệu interface Tunnel chỉ có ý nghĩa cục bộ.',
    },
    {
      q: 'Khi chạy OSPF trên DMVPN Phase 2 với network type là "broadcast", cần cấu hình gì trên tất cả các Spoke?',
      options: ['ip ospf priority 255', 'ip ospf priority 0 (để đảm bảo Hub luôn là DR và Spoke không bao giờ làm DR/BDR)', 'no ip split-horizon', 'ip ospf network point-to-point'],
      answer: 1,
      explain: 'Với OSPF broadcast trên DMVPN, Hub phải là DR duy nhất (vì các Spoke ban đầu không có full-mesh multicast tới nhau). Đặt priority 0 trên mọi Spoke ngăn Spoke tham gia bầu DR/BDR.',
    },
    {
      q: 'Trong cấu hình IPsec bảo vệ DMVPN, tại sao thường chọn "mode transport" thay vì "mode tunnel" trong transform-set?',
      options: ['Mode tunnel không chạy với mGRE', 'GRE đã đóng gói IP header mới rồi; dùng transport mode giúp tránh thêm 20 byte IP header trùng lặp, giảm overhead', 'Mode transport mã hoá mạnh hơn', 'Mode transport không cần IKE'],
      answer: 1,
      explain: 'GRE tunnel đã có outer IP header. IPsec transport mode bảo vệ gói GRE mà không tạo thêm một lớp IP header thừa nữa.',
    },
    {
      q: 'Trong kết quả "show dmvpn", một entry Spoke-to-Spoke có trạng thái "UP" và cột Attr hiển thị "D". Ý nghĩa của chữ "D"?',
      options: ['Down', 'Dynamic (tunnel Spoke-to-Spoke được thiết lập động qua NHRP)', 'Default route', 'Disabled'],
      answer: 1,
      explain: 'Trong show dmvpn, "S" là Static (mapping tĩnh tới Hub), còn "D" là Dynamic (Spoke đăng ký với Hub hoặc tunnel Spoke-to-Spoke động).',
    },
    {
      q: 'Trong DMVPN Phase 2 chạy EIGRP, hai lệnh nào cần cấu hình trên interface Tunnel0 của Hub?',
      options: ['ip nhrp redirect và ip nhrp shortcut', 'no ip split-horizon eigrp <AS> và no ip next-hop-self eigrp <AS>', 'eigrp stub và passive-interface', 'ip summary-address và ip nhrp redirect'],
      answer: 1,
      explain: 'Hub cần tắt split-horizon để quảng bá route giữa các Spoke, và tắt next-hop-self để giữ nguyên Tunnel IP của Spoke gốc cho kết nối trực tiếp Phase 2.',
    },
  ],
};
