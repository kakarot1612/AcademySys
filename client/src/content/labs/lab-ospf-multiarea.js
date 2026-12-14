export default {
  id: 'lab-ospf-multiarea',
  exam: 'ENCOR',
  topicId: 'encor-ospf',
  title: 'OSPF Multi-Area (Area 0, Area 1, Area 2)',
  difficulty: 'intermediate',
  minutes: 30,
  kind: 'config',
  description: `## Bối cảnh
Triển khai định tuyến **OSPFv2 Multi-Area** trên mạng gồm 4 router **R1 — R2 — R3 — R4** chia làm 3 vùng:
- **Area 1**: R1 (Loopback0 \`10.1.1.1/32\`) và link R1–R2 (\`10.0.12.0/30\`).
- **Area 0 (Backbone)**: link R2–R3 (\`10.0.23.0/30\`).
- **Area 2**: link R3–R4 (\`10.0.34.0/30\`) và R4 (Loopback0 \`10.4.4.4/32\`).

## Yêu cầu
1. Cấu hình **OSPF process 1** trên cả 4 router với \`router-id\` lần lượt là \`1.1.1.1\`, \`2.2.2.2\`, \`3.3.3.3\`, \`4.4.4.4\`.
2. Quảng bá đúng các subnet vào từng Area tương ứng (R2 và R3 đóng vai trò ABR).
3. Cấu hình \`passive-interface Loopback0\` trên **R1** và **R4** để không gửi Hello ra cổng Loopback.
4. Xác minh các route Inter-Area (\`O IA\`) trong bảng định tuyến và ping thành công giữa \`10.1.1.1\` và \`10.4.4.4\`.`,
  topology: {
    nodes: [
      { id: 'R1', type: 'router', x: 80, y: 150 },
      { id: 'R2', type: 'router', x: 230, y: 150 },
      { id: 'R3', type: 'router', x: 380, y: 150 },
      { id: 'R4', type: 'router', x: 530, y: 150 },
    ],
    links: [
      { a: 'R1', ai: 'GigabitEthernet0/0', b: 'R2', bi: 'GigabitEthernet0/0' },
      { a: 'R2', ai: 'GigabitEthernet0/1', b: 'R3', bi: 'GigabitEthernet0/0' },
      { a: 'R3', ai: 'GigabitEthernet0/1', b: 'R4', bi: 'GigabitEthernet0/0' },
    ],
    notes: [
      { x: 155, y: 95, text: 'Area 1 (10.0.12.0/30)' },
      { x: 305, y: 95, text: 'Area 0 (10.0.23.0/30)' },
      { x: 455, y: 95, text: 'Area 2 (10.0.34.0/30)' },
      { x: 80, y: 210, text: 'Lo0: 10.1.1.1/32' },
      { x: 530, y: 210, text: 'Lo0: 10.4.4.4/32' },
    ],
  },
  initialConfig: {
    R1: `hostname R1
!
interface Loopback0
 ip address 10.1.1.1 255.255.255.255
!
interface GigabitEthernet0/0
 ip address 10.0.12.1 255.255.255.252
 no shutdown
!`,
    R2: `hostname R2
!
interface GigabitEthernet0/0
 ip address 10.0.12.2 255.255.255.252
 no shutdown
!
interface GigabitEthernet0/1
 ip address 10.0.23.1 255.255.255.252
 no shutdown
!`,
    R3: `hostname R3
!
interface GigabitEthernet0/0
 ip address 10.0.23.2 255.255.255.252
 no shutdown
!
interface GigabitEthernet0/1
 ip address 10.0.34.1 255.255.255.252
 no shutdown
!`,
    R4: `hostname R4
!
interface Loopback0
 ip address 10.4.4.4 255.255.255.255
!
interface GigabitEthernet0/0
 ip address 10.0.34.2 255.255.255.252
 no shutdown
!`,
  },
  tasks: [
    {
      id: 't1',
      text: 'Cấu hình `router ospf 1` và `router-id` tương ứng (`1.1.1.1` → `4.4.4.4`) trên cả 4 router, đồng thời bật `passive-interface Loopback0` trên **R1** và **R4**.',
      checks: [
        { type: 'config', device: 'R1', section: 'router ospf 1', line: 'router-id 1.1.1.1' },
        { type: 'config', device: 'R2', section: 'router ospf 1', line: 'router-id 2.2.2.2' },
        { type: 'config', device: 'R3', section: 'router ospf 1', line: 'router-id 3.3.3.3' },
        { type: 'config', device: 'R4', section: 'router ospf 1', line: 'router-id 4.4.4.4' },
        { type: 'config', device: 'R1', section: 'router ospf 1', line: 'passive-interface Loopback0' },
        { type: 'config', device: 'R4', section: 'router ospf 1', line: 'passive-interface Loopback0' },
      ],
      hint: 'Trong `router ospf 1`: dùng lệnh `router-id x.x.x.x` và `passive-interface Loopback0`.',
    },
    {
      id: 't2',
      text: 'Thiết lập quan hệ láng giềng OSPF trên đúng các Area: **R1–R2** (Area 1), **R2–R3** (Area 0), **R3–R4** (Area 2).',
      checks: [
        { type: 'neighbor', device: 'R1', protocol: 'ospf', neighbor: '2.2.2.2' },
        { type: 'neighbor', device: 'R2', protocol: 'ospf', neighbor: '3.3.3.3' },
        { type: 'neighbor', device: 'R3', protocol: 'ospf', neighbor: '4.4.4.4' },
      ],
      hint: 'Dùng lệnh `network <ip> <wildcard> area <area-id>` trong `router ospf 1`. Kiểm tra bằng `show ip ospf neighbor`.',
    },
    {
      id: 't3',
      text: 'Xác minh bảng định tuyến có route Inter-Area (`O IA`): **R1** học được `10.4.4.4/32` dạng `O IA` và **R4** học được `10.1.1.1/32` dạng `O IA`.',
      checks: [
        { type: 'route', device: 'R1', prefix: '10.4.4.4/32', protocol: 'O IA' },
        { type: 'route', device: 'R4', prefix: '10.1.1.1/32', protocol: 'O IA' },
      ],
      hint: 'Đảm bảo đã quảng bá cả Loopback0 của R1 vào Area 1 và Loopback0 của R4 vào Area 2. Kiểm tra bằng `show ip route ospf`.',
    },
    {
      id: 't4',
      text: 'Kiểm tra kết nối đầu cuối: ping từ **R1** (`Loopback0`) tới **R4** (`10.4.4.4`).',
      checks: [
        { type: 'ping', device: 'R1', target: '10.4.4.4', source: 'Loopback0' },
      ],
      hint: 'Chạy `ping 10.4.4.4 source Loopback0` trên R1.',
    },
  ],
  solution: {
    R1: `router ospf 1
 router-id 1.1.1.1
 passive-interface Loopback0
 network 10.1.1.1 0.0.0.0 area 1
 network 10.0.12.0 0.0.0.3 area 1
!`,
    R2: `router ospf 1
 router-id 2.2.2.2
 network 10.0.12.0 0.0.0.3 area 1
 network 10.0.23.0 0.0.0.3 area 0
!`,
    R3: `router ospf 1
 router-id 3.3.3.3
 network 10.0.23.0 0.0.0.3 area 0
 network 10.0.34.0 0.0.0.3 area 2
!`,
    R4: `router ospf 1
 router-id 4.4.4.4
 passive-interface Loopback0
 network 10.4.4.4 0.0.0.0 area 2
 network 10.0.34.0 0.0.0.3 area 2
!`,
  },
};
