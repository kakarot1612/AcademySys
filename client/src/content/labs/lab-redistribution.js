export default {
  id: 'lab-redistribution',
  exam: 'ENARSI',
  topicId: 'enarsi-redistribution',
  title: 'Mutual Redistribution OSPF <-> EIGRP',
  difficulty: 'advanced',
  minutes: 30,
  kind: 'config',
  description: `## Bối cảnh
Sau khi sáp nhập hai chi nhánh, miền bên trái (**R1 — R2**) đang chạy **EIGRP AS 100** còn miền bên phải (**R2 — R3**) chạy **OSPF Process 1 (Area 0)**. Router **R2** đóng vai trò **ASBR** kết nối cả hai miền định tuyến.

## Yêu cầu
1. Trên **R2**, cấu hình **Redistribution từ EIGRP 100 vào OSPF 1** (nhớ từ khóa \`subnets\` để phân phối cả các mạng không classful).
2. Trên **R2**, cấu hình **Redistribution từ OSPF 1 vào EIGRP 100** kèm **seed metric** hợp lệ (ví dụ \`metric 10000 100 255 1 1500\`).
3. Xác minh **R1** học được Loopback0 của R3 (\`10.3.3.3/32\`) dạng \`D EX\`, **R3** học được Loopback0 của R1 (\`10.1.1.0/24\`) dạng \`O E2\`, và ping thành công giữa hai đầu.`,
  topology: {
    nodes: [
      { id: 'R1', type: 'router', x: 110, y: 150 },
      { id: 'R2', type: 'router', x: 300, y: 150 },
      { id: 'R3', type: 'router', x: 490, y: 150 },
    ],
    links: [
      { a: 'R1', ai: 'GigabitEthernet0/0', b: 'R2', bi: 'GigabitEthernet0/0' },
      { a: 'R2', ai: 'GigabitEthernet0/1', b: 'R3', bi: 'GigabitEthernet0/0' },
    ],
    notes: [
      { x: 205, y: 100, text: 'EIGRP AS 100 (10.0.12.0/30)' },
      { x: 395, y: 100, text: 'OSPF Area 0 (10.0.23.0/30)' },
      { x: 300, y: 210, text: 'ASBR' },
      { x: 110, y: 210, text: 'Lo0: 10.1.1.1/24' },
      { x: 490, y: 210, text: 'Lo0: 10.3.3.3/32' },
    ],
  },
  initialConfig: {
    R1: `hostname R1
!
interface Loopback0
 ip address 10.1.1.1 255.255.255.0
!
interface GigabitEthernet0/0
 ip address 10.0.12.1 255.255.255.252
 no shutdown
!
router eigrp 100
 no auto-summary
 network 10.1.1.0 0.0.0.255
 network 10.0.12.0 0.0.0.3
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
!
router eigrp 100
 no auto-summary
 network 10.0.12.0 0.0.0.3
!
router ospf 1
 router-id 2.2.2.2
 network 10.0.23.0 0.0.0.3 area 0
!`,
    R3: `hostname R3
!
interface Loopback0
 ip address 10.3.3.3 255.255.255.255
!
interface GigabitEthernet0/0
 ip address 10.0.23.2 255.255.255.252
 no shutdown
!
router ospf 1
 router-id 3.3.3.3
 network 10.3.3.3 0.0.0.0 area 0
 network 10.0.23.0 0.0.0.3 area 0
!`,
  },
  tasks: [
    {
      id: 't1',
      text: 'Trên **R2**, phân phối tuyến từ **EIGRP 100** sang **OSPF 1** kèm từ khóa `subnets`.',
      checks: [
        { type: 'config', device: 'R2', section: 'router ospf 1', line: '/^redistribute eigrp 100 subnets/' },
        { type: 'route', device: 'R3', prefix: '10.1.1.0/24', protocol: 'O E2' },
      ],
      hint: 'Trong `router ospf 1` trên R2 gõ: `redistribute eigrp 100 subnets`. Kiểm tra trên R3 bằng `show ip route ospf`.',
    },
    {
      id: 't2',
      text: 'Trên **R2**, phân phối tuyến từ **OSPF 1** sang **EIGRP 100** với seed metric.',
      checks: [
        { type: 'config', device: 'R2', section: 'router eigrp 100', line: '/^redistribute ospf 1 metric /' },
        { type: 'route', device: 'R1', prefix: '10.3.3.3/32', protocol: 'D EX' },
      ],
      hint: 'Trong `router eigrp 100` trên R2 gõ: `redistribute ospf 1 metric 10000 100 255 1 1500`. Kiểm tra trên R1 bằng `show ip route eigrp`.',
    },
    {
      id: 't3',
      text: 'Kiểm tra kết nối đầu cuối giữa hai miền định tuyến: ping từ **R1** (`Loopback0`) tới **R3** (`10.3.3.3`).',
      checks: [
        { type: 'ping', device: 'R1', target: '10.3.3.3', source: 'Loopback0' },
        { type: 'ping', device: 'R3', target: '10.1.1.1', source: 'Loopback0' },
      ],
      hint: 'Chạy `ping 10.3.3.3 source Loopback0` trên R1 và `ping 10.1.1.1 source Loopback0` trên R3.',
    },
  ],
  solution: {
    R2: `router ospf 1
 redistribute eigrp 100 subnets
!
router eigrp 100
 redistribute ospf 1 metric 10000 100 255 1 1500
!`,
  },
};
