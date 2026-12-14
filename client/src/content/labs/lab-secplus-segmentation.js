export default {
  id: 'lab-secplus-segmentation',
  exam: 'SECPLUS',
  topicId: 'secplus-network-arch',
  title: 'Phân vùng mạng Zero-Trust bằng VRF & VLAN',
  difficulty: 'intermediate',
  minutes: 30,
  kind: 'config',
  description: `## Bối cảnh
Router biên **Edge-R1** kết nối đồng thời vùng mạng nội bộ doanh nghiệp (**Corp**) và vùng mạng khách (**Guest**). Hiện tại tất cả các cổng đều nằm chung bảng định tuyến toàn cục (flat network), khiến máy khách **Guest-PC** có thể truy cập trực tiếp vào máy chủ nội bộ **Corp-Srv**, vi phạm nguyên tắc **Zero-Trust / Network Segmentation**.

## Bảng địa chỉ IP & Phân vùng
| Vùng | VRF | Kết nối | IP thiết bị đầu cuối | IP trên Edge-R1 |
|---|---|---|---|---|
| **Corp LAN** | \`CORP\` | Corp-PC — Edge-R1 Gi0/0 | 10.10.10.10 /24 | 10.10.10.1 /24 |
| **Corp Server** | \`CORP\` | Corp-Srv — Edge-R1 Gi0/1 | 10.10.20.10 /24 | 10.10.20.1 /24 |
| **Guest WiFi** | \`GUEST\` | Guest-PC — Edge-R1 Gi0/2 | 172.16.10.10 /24 | 172.16.10.1 /24 |
| **Guest Exit** | \`GUEST\` | Guest-GW — Edge-R1 Gi0/3 | 172.16.20.10 /24 | 172.16.20.1 /24 |

## Yêu cầu
1. Tạo hai VRF \`CORP\` và \`GUEST\` trên **Edge-R1**.
2. Gán \`Gi0/0\` và \`Gi0/1\` vào VRF \`CORP\`, gán \`Gi0/2\` và \`Gi0/3\` vào VRF \`GUEST\` (đảm bảo giữ đúng địa chỉ IP và trạng thái \`no shutdown\`).
3. Xác minh cô lập Zero-Trust: **Corp-PC** ping được **Corp-Srv**, **Guest-PC** ping được **Guest-GW**, nhưng **Guest-PC** KHÔNG thể truy cập **Corp-Srv**.`,
  topology: {
    nodes: [
      { id: 'Corp-PC', type: 'pc', x: 90, y: 80 },
      { id: 'Guest-PC', type: 'pc', x: 90, y: 250 },
      { id: 'Edge-R1', type: 'router', x: 300, y: 165 },
      { id: 'Corp-Srv', type: 'pc', x: 510, y: 80 },
      { id: 'Guest-GW', type: 'pc', x: 510, y: 250 },
    ],
    links: [
      { a: 'Corp-PC', ai: 'GigabitEthernet0/0', b: 'Edge-R1', bi: 'GigabitEthernet0/0' },
      { a: 'Corp-Srv', ai: 'GigabitEthernet0/0', b: 'Edge-R1', bi: 'GigabitEthernet0/1' },
      { a: 'Guest-PC', ai: 'GigabitEthernet0/0', b: 'Edge-R1', bi: 'GigabitEthernet0/2' },
      { a: 'Guest-GW', ai: 'GigabitEthernet0/0', b: 'Edge-R1', bi: 'GigabitEthernet0/3' },
    ],
    notes: [
      { x: 300, y: 50, text: 'VRF CORP (10.10.x.0/24)' },
      { x: 300, y: 280, text: 'VRF GUEST (172.16.x.0/24)' },
    ],
  },
  initialConfig: {
    'Corp-PC': `hostname Corp-PC
!
no ip routing
ip default-gateway 10.10.10.1
!
interface GigabitEthernet0/0
 ip address 10.10.10.10 255.255.255.0
 no shutdown
!`,
    'Corp-Srv': `hostname Corp-Srv
!
no ip routing
ip default-gateway 10.10.20.1
!
interface GigabitEthernet0/0
 ip address 10.10.20.10 255.255.255.0
 no shutdown
!`,
    'Guest-PC': `hostname Guest-PC
!
no ip routing
ip default-gateway 172.16.10.1
!
interface GigabitEthernet0/0
 ip address 172.16.10.10 255.255.255.0
 no shutdown
!`,
    'Guest-GW': `hostname Guest-GW
!
no ip routing
ip default-gateway 172.16.20.1
!
interface GigabitEthernet0/0
 ip address 172.16.20.10 255.255.255.0
 no shutdown
!`,
    'Edge-R1': `hostname Edge-R1
!
interface GigabitEthernet0/0
 ip address 10.10.10.1 255.255.255.0
 no shutdown
!
interface GigabitEthernet0/1
 ip address 10.10.20.1 255.255.255.0
 no shutdown
!
interface GigabitEthernet0/2
 ip address 172.16.10.1 255.255.255.0
 no shutdown
!
interface GigabitEthernet0/3
 ip address 172.16.20.1 255.255.255.0
 no shutdown
!`,
  },
  tasks: [
    {
      id: 't1',
      text: 'Tạo hai VRF `CORP` và `GUEST` trên **Edge-R1**.',
      checks: [
        { type: 'config', device: 'Edge-R1', line: '/^(vrf definition|ip vrf) CORP$/' },
        { type: 'config', device: 'Edge-R1', line: '/^(vrf definition|ip vrf) GUEST$/' },
      ],
      hint: 'Trên Edge-R1 gõ `vrf definition CORP` (kèm `address-family ipv4`) và `vrf definition GUEST`.',
    },
    {
      id: 't2',
      text: 'Gán `Gi0/0`, `Gi0/1` vào VRF `CORP` và `Gi0/2`, `Gi0/3` vào VRF `GUEST` trên **Edge-R1** kèm đúng địa chỉ IP.',
      checks: [
        { type: 'config', device: 'Edge-R1', section: 'interface GigabitEthernet0/0', line: '/^(ip )?vrf forwarding CORP$/' },
        { type: 'config', device: 'Edge-R1', section: 'interface GigabitEthernet0/1', line: '/^(ip )?vrf forwarding CORP$/' },
        { type: 'config', device: 'Edge-R1', section: 'interface GigabitEthernet0/2', line: '/^(ip )?vrf forwarding GUEST$/' },
        { type: 'config', device: 'Edge-R1', section: 'interface GigabitEthernet0/3', line: '/^(ip )?vrf forwarding GUEST$/' },
        { type: 'route', device: 'Edge-R1', vrf: 'CORP', prefix: '10.10.10.0/24', protocol: 'C' },
        { type: 'route', device: 'Edge-R1', vrf: 'GUEST', prefix: '172.16.10.0/24', protocol: 'C' },
      ],
      hint: 'Vào từng interface trên Edge-R1, gõ `vrf forwarding CORP` (hoặc `GUEST`) và cấu hình lại `ip address` nếu cần.',
    },
    {
      id: 't3',
      text: 'Xác minh phân vùng Zero-Trust: **Corp-PC** ping được **Corp-Srv** (`10.10.20.10`), **Guest-PC** ping được **Guest-GW** (`172.16.20.10`), và **Guest-PC** KHÔNG thể ping **Corp-Srv** (`10.10.20.10`).',
      checks: [
        { type: 'ping', device: 'Corp-PC', target: '10.10.20.10', expect: true },
        { type: 'ping', device: 'Guest-PC', target: '172.16.20.10', expect: true },
        { type: 'ping', device: 'Guest-PC', target: '10.10.20.10', expect: false },
      ],
      hint: 'Kiểm tra bằng `show vrf`, `show ip route vrf CORP`, `show ip route vrf GUEST` trên Edge-R1 và chạy lệnh ping từ Corp-PC và Guest-PC.',
    },
  ],
  solution: {
    'Edge-R1': `vrf definition CORP
 address-family ipv4
 exit-address-family
!
vrf definition GUEST
 address-family ipv4
 exit-address-family
!
interface GigabitEthernet0/0
 vrf forwarding CORP
 ip address 10.10.10.1 255.255.255.0
 no shutdown
!
interface GigabitEthernet0/1
 vrf forwarding CORP
 ip address 10.10.20.1 255.255.255.0
 no shutdown
!
interface GigabitEthernet0/2
 vrf forwarding GUEST
 ip address 172.16.10.1 255.255.255.0
 no shutdown
!
interface GigabitEthernet0/3
 vrf forwarding GUEST
 ip address 172.16.20.1 255.255.255.0
 no shutdown
!`,
  },
};
