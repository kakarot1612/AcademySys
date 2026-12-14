export default {
  id: 'lab-vrf-lite',
  exam: 'ENARSI',
  topicId: 'enarsi-vrf',
  title: 'VRF-Lite Segmentation (Customer A & B)',
  difficulty: 'intermediate',
  minutes: 30,
  kind: 'config',
  description: `## Bối cảnh
Router biên **PE1** phục vụ đồng thời hai khách hàng **Customer A** (**CE-A1**, **CE-A2**) và **Customer B** (**CE-B1**, **CE-B2**). Hiện tại tất cả các cổng của **PE1** đều đang nằm trong bảng định tuyến toàn cục (global routing table), dẫn đến hai khách hàng có thể nhìn thấy nhau.

## Bảng địa chỉ IP
| Khách hàng | VRF | Kết nối | IP phía CE | IP phía PE1 |
|---|---|---|---|---|
| **CUST_A** | \`CUST_A\` | CE-A1 — PE1 Gi0/0 | 10.10.1.1 /24 | 10.10.1.254 /24 |
| **CUST_A** | \`CUST_A\` | CE-A2 — PE1 Gi0/1 | 10.10.2.2 /24 | 10.10.2.254 /24 |
| **CUST_B** | \`CUST_B\` | CE-B1 — PE1 Gi0/2 | 10.20.1.1 /24 | 10.20.1.254 /24 |
| **CUST_B** | \`CUST_B\` | CE-B2 — PE1 Gi0/3 | 10.20.2.2 /24 | 10.20.2.254 /24 |

## Yêu cầu
1. Tạo hai VRF \`CUST_A\` và \`CUST_B\` trên **PE1** (\`vrf definition CUST_A\` / \`CUST_B\`).
2. Gán \`Gi0/0\` và \`Gi0/1\` vào VRF \`CUST_A\`, gán \`Gi0/2\` và \`Gi0/3\` vào VRF \`CUST_B\` (đảm bảo giữ đúng địa chỉ IP và \`no shutdown\`).
3. Xác minh cô lập lưu lượng: **CE-A1** ping được **CE-A2**, **CE-B1** ping được **CE-B2**, nhưng **CE-A1** KHÔNG thể ping sang **CE-B1**.`,
  topology: {
    nodes: [
      { id: 'CE-A1', type: 'router', x: 90, y: 80 },
      { id: 'CE-B1', type: 'router', x: 90, y: 250 },
      { id: 'PE1', type: 'router', x: 300, y: 165 },
      { id: 'CE-A2', type: 'router', x: 510, y: 80 },
      { id: 'CE-B2', type: 'router', x: 510, y: 250 },
    ],
    links: [
      { a: 'CE-A1', ai: 'GigabitEthernet0/0', b: 'PE1', bi: 'GigabitEthernet0/0' },
      { a: 'CE-A2', ai: 'GigabitEthernet0/0', b: 'PE1', bi: 'GigabitEthernet0/1' },
      { a: 'CE-B1', ai: 'GigabitEthernet0/0', b: 'PE1', bi: 'GigabitEthernet0/2' },
      { a: 'CE-B2', ai: 'GigabitEthernet0/0', b: 'PE1', bi: 'GigabitEthernet0/3' },
    ],
    notes: [
      { x: 300, y: 55, text: 'VRF CUST_A (10.10.x.0/24)' },
      { x: 300, y: 280, text: 'VRF CUST_B (10.20.x.0/24)' },
    ],
  },
  initialConfig: {
    'CE-A1': `hostname CE-A1
!
interface GigabitEthernet0/0
 ip address 10.10.1.1 255.255.255.0
 no shutdown
!
ip route 0.0.0.0 0.0.0.0 10.10.1.254
!`,
    'CE-A2': `hostname CE-A2
!
interface GigabitEthernet0/0
 ip address 10.10.2.2 255.255.255.0
 no shutdown
!
ip route 0.0.0.0 0.0.0.0 10.10.2.254
!`,
    'CE-B1': `hostname CE-B1
!
interface GigabitEthernet0/0
 ip address 10.20.1.1 255.255.255.0
 no shutdown
!
ip route 0.0.0.0 0.0.0.0 10.20.1.254
!`,
    'CE-B2': `hostname CE-B2
!
interface GigabitEthernet0/0
 ip address 10.20.2.2 255.255.255.0
 no shutdown
!
ip route 0.0.0.0 0.0.0.0 10.20.2.254
!`,
    PE1: `hostname PE1
!
interface GigabitEthernet0/0
 ip address 10.10.1.254 255.255.255.0
 no shutdown
!
interface GigabitEthernet0/1
 ip address 10.10.2.254 255.255.255.0
 no shutdown
!
interface GigabitEthernet0/2
 ip address 10.20.1.254 255.255.255.0
 no shutdown
!
interface GigabitEthernet0/3
 ip address 10.20.2.254 255.255.255.0
 no shutdown
!`,
  },
  tasks: [
    {
      id: 't1',
      text: 'Tạo hai VRF `CUST_A` và `CUST_B` trên **PE1**.',
      checks: [
        { type: 'config', device: 'PE1', line: '/^(vrf definition|ip vrf) CUST_A$/' },
        { type: 'config', device: 'PE1', line: '/^(vrf definition|ip vrf) CUST_B$/' },
      ],
      hint: 'Trên PE1 gõ `vrf definition CUST_A` (kèm `address-family ipv4`) và `vrf definition CUST_B`.',
    },
    {
      id: 't2',
      text: 'Gán `Gi0/0`, `Gi0/1` vào VRF `CUST_A` và `Gi0/2`, `Gi0/3` vào VRF `CUST_B` trên **PE1**.',
      checks: [
        { type: 'config', device: 'PE1', section: 'interface GigabitEthernet0/0', line: '/^(ip )?vrf forwarding CUST_A$/' },
        { type: 'config', device: 'PE1', section: 'interface GigabitEthernet0/1', line: '/^(ip )?vrf forwarding CUST_A$/' },
        { type: 'config', device: 'PE1', section: 'interface GigabitEthernet0/2', line: '/^(ip )?vrf forwarding CUST_B$/' },
        { type: 'config', device: 'PE1', section: 'interface GigabitEthernet0/3', line: '/^(ip )?vrf forwarding CUST_B$/' },
        { type: 'route', device: 'PE1', vrf: 'CUST_A', prefix: '10.10.1.0/24', protocol: 'C' },
        { type: 'route', device: 'PE1', vrf: 'CUST_B', prefix: '10.20.1.0/24', protocol: 'C' },
      ],
      hint: 'Vào từng interface trên PE1 và gõ `vrf forwarding CUST_A` (hoặc `CUST_B`), đảm bảo địa chỉ IP vẫn được cấu hình đúng.',
    },
    {
      id: 't3',
      text: 'Xác minh kết nối nội bộ từng khách hàng và tính cô lập: **CE-A1** ping **CE-A2**, **CE-B1** ping **CE-B2**, và **CE-A1** không thể ping **CE-B1**.',
      checks: [
        { type: 'ping', device: 'CE-A1', target: '10.10.2.2', expect: true },
        { type: 'ping', device: 'CE-B1', target: '10.20.2.2', expect: true },
        { type: 'ping', device: 'CE-A1', target: '10.20.1.1', expect: false },
      ],
      hint: 'Kiểm tra bằng `show vrf`, `show ip route vrf CUST_A`, `show ip route vrf CUST_B` trên PE1 và thử ping từ các router CE.',
    },
  ],
  solution: {
    PE1: `vrf definition CUST_A
 address-family ipv4
 exit-address-family
!
vrf definition CUST_B
 address-family ipv4
 exit-address-family
!
interface GigabitEthernet0/0
 vrf forwarding CUST_A
 ip address 10.10.1.254 255.255.255.0
 no shutdown
!
interface GigabitEthernet0/1
 vrf forwarding CUST_A
 ip address 10.10.2.254 255.255.255.0
 no shutdown
!
interface GigabitEthernet0/2
 vrf forwarding CUST_B
 ip address 10.20.1.254 255.255.255.0
 no shutdown
!
interface GigabitEthernet0/3
 vrf forwarding CUST_B
 ip address 10.20.2.254 255.255.255.0
 no shutdown
!`,
  },
};
