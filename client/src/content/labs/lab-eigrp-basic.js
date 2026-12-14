export default {
  id: 'lab-eigrp-basic',
  exam: 'ENCOR',
  topicId: 'encor-eigrp',
  title: 'EIGRP AS 100 & Passive Interface',
  difficulty: 'basic',
  minutes: 25,
  kind: 'config',
  description: `## Bối cảnh
Triển khai định tuyến động **EIGRP Autonomous System 100** trên 3 router **R1 — R2 — R3**. Mỗi router có một mạng Loopback mô phỏng mạng LAN cục bộ.

## Bảng địa chỉ IP
| Thiết bị | Interface | IP Address / Mask | Ghi chú |
|---|---|---|---|
| **R1** | Loopback0 | 172.16.1.1 /24 | LAN R1 (passive) |
| **R1** | Gi0/0 | 10.0.12.1 /30 | Link tới R2 |
| **R2** | Gi0/0 | 10.0.12.2 /30 | Link tới R1 |
| **R2** | Gi0/1 | 10.0.23.1 /30 | Link tới R3 |
| **R3** | Gi0/0 | 10.0.23.2 /30 | Link tới R2 |
| **R3** | Loopback0 | 172.16.3.1 /24 | LAN R3 (passive) |

## Yêu cầu
1. Bật \`router eigrp 100\` và tắt tự động tóm tắt (\`no auto-summary\`) trên cả 3 router.
2. Quảng bá các link transit và các mạng Loopback vào EIGRP 100.
3. Cấu hình \`passive-interface Loopback0\` trên **R1** và **R3** để ngăn gửi EIGRP Hello ra mạng LAN.
4. Xác minh láng giềng EIGRP, bảng định tuyến (\`D\`) và ping giữa hai mạng Loopback.`,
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
      { x: 205, y: 105, text: '10.0.12.0/30' },
      { x: 395, y: 105, text: '10.0.23.0/30' },
      { x: 110, y: 210, text: 'Lo0: 172.16.1.1/24' },
      { x: 490, y: 210, text: 'Lo0: 172.16.3.1/24' },
    ],
  },
  initialConfig: {
    R1: `hostname R1
!
interface Loopback0
 ip address 172.16.1.1 255.255.255.0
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
interface Loopback0
 ip address 172.16.3.1 255.255.255.0
!
interface GigabitEthernet0/0
 ip address 10.0.23.2 255.255.255.252
 no shutdown
!`,
  },
  tasks: [
    {
      id: 't1',
      text: 'Cấu hình `router eigrp 100` và `no auto-summary` trên **R1**, **R2**, **R3**.',
      checks: [
        { type: 'config', device: 'R1', section: 'router eigrp 100', line: 'no auto-summary' },
        { type: 'config', device: 'R2', section: 'router eigrp 100', line: 'no auto-summary' },
        { type: 'config', device: 'R3', section: 'router eigrp 100', line: 'no auto-summary' },
      ],
      hint: 'Vào `router eigrp 100` trên từng router và gõ `no auto-summary`.',
    },
    {
      id: 't2',
      text: 'Quảng bá các đường kết nối và thiết lập quan hệ láng giềng EIGRP giữa **R1–R2** và **R2–R3**.',
      checks: [
        { type: 'neighbor', device: 'R1', protocol: 'eigrp', neighbor: '10.0.12.2' },
        { type: 'neighbor', device: 'R2', protocol: 'eigrp', neighbor: '10.0.23.2' },
      ],
      hint: 'Dùng `network 10.0.12.0 0.0.0.3` (hoặc `network 10.0.0.0`) trong `router eigrp 100`. Kiểm tra bằng `show ip eigrp neighbors`.',
    },
    {
      id: 't3',
      text: 'Quảng bá mạng Loopback (`172.16.1.0/24` trên R1, `172.16.3.0/24` trên R3) và cấu hình `passive-interface Loopback0` trên **R1** và **R3**.',
      checks: [
        { type: 'config', device: 'R1', section: 'router eigrp 100', line: 'passive-interface Loopback0' },
        { type: 'config', device: 'R3', section: 'router eigrp 100', line: 'passive-interface Loopback0' },
        { type: 'route', device: 'R1', prefix: '172.16.3.0/24', protocol: 'D' },
        { type: 'route', device: 'R3', prefix: '172.16.1.0/24', protocol: 'D' },
      ],
      hint: 'Thêm `network 172.16.1.0 0.0.0.255` và `passive-interface Loopback0` trên R1 (tương tự `172.16.3.0 0.0.0.255` trên R3).',
    },
    {
      id: 't4',
      text: 'Kiểm tra kết nối đầu cuối: ping từ **R1** (`Loopback0`) tới **R3** (`172.16.3.1`).',
      checks: [
        { type: 'ping', device: 'R1', target: '172.16.3.1', source: 'Loopback0' },
      ],
      hint: 'Chạy `ping 172.16.3.1 source Loopback0` trên R1.',
    },
  ],
  solution: {
    R1: `router eigrp 100
 no auto-summary
 passive-interface Loopback0
 network 10.0.12.0 0.0.0.3
 network 172.16.1.0 0.0.0.255
!`,
    R2: `router eigrp 100
 no auto-summary
 network 10.0.12.0 0.0.0.3
 network 10.0.23.0 0.0.0.3
!`,
    R3: `router eigrp 100
 no auto-summary
 passive-interface Loopback0
 network 10.0.23.0 0.0.0.3
 network 172.16.3.0 0.0.0.255
!`,
  },
};
