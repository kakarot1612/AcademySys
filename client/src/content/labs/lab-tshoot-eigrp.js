export default {
  id: 'lab-tshoot-eigrp',
  exam: 'ENARSI',
  topicId: 'enarsi-eigrp',
  title: 'Troubleshooting EIGRP K-values, AS & Passive-Interface',
  difficulty: 'intermediate',
  minutes: 30,
  kind: 'troubleshoot',
  description: `## Bối cảnh
Mạng doanh nghiệp dùng **EIGRP AS 100** trên 3 router **R1 — R2 — R3** nhưng toàn bộ quan hệ láng giềng EIGRP đang bị sập và **R1** không thể kết nối tới **R3 Loopback0** (\`10.3.3.3\`).

## Nhiệm vụ khắc phục sự cố
Sử dụng \`show ip protocols\`, \`show running-config\` và \`show ip eigrp neighbors\` để phát hiện và sửa **3 lỗi**:
1. **Passive-interface nhầm cổng transit** trên **R1** (\`GigabitEthernet0/0\`).
2. **Sai Autonomous System (AS)** trên **R2** (đang chạy AS 200 thay vì AS 100).
3. **Lệch K-values (metric weights)** trên **R3** (đưa về mặc định \`0 1 0 1 0 0\`).`,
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
      { x: 205, y: 105, text: '10.0.12.0/30 (AS 100)' },
      { x: 395, y: 105, text: '10.0.23.0/30 (AS 100)' },
      { x: 110, y: 210, text: 'Lo0: 10.1.1.1/24' },
      { x: 490, y: 210, text: 'Lo0: 10.3.3.3/24' },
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
 passive-interface GigabitEthernet0/0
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
router eigrp 200
 no auto-summary
 network 10.0.12.0 0.0.0.3
 network 10.0.23.0 0.0.0.3
!`,
    R3: `hostname R3
!
interface Loopback0
 ip address 10.3.3.3 255.255.255.0
!
interface GigabitEthernet0/0
 ip address 10.0.23.2 255.255.255.252
 no shutdown
!
router eigrp 100
 no auto-summary
 metric weights 0 1 1 1 0 0
 network 10.3.3.0 0.0.0.255
 network 10.0.23.0 0.0.0.3
!`,
  },
  tasks: [
    {
      id: 't1',
      text: 'Gỡ bỏ `passive-interface GigabitEthernet0/0` trên **R1** và chuyển tiến trình EIGRP của **R2** sang **AS 100** để thiết lập láng giềng **R1–R2**.',
      checks: [
        { type: 'config', device: 'R1', section: 'router eigrp 100', line: 'passive-interface GigabitEthernet0/0', absent: true },
        { type: 'neighbor', device: 'R1', protocol: 'eigrp', neighbor: '10.0.12.2' },
        { type: 'neighbor', device: 'R2', protocol: 'eigrp', neighbor: '10.0.12.1' },
      ],
      hint: 'Trên R1 vào `router eigrp 100` gõ `no passive-interface GigabitEthernet0/0`. Trên R2 gõ `no router eigrp 200` rồi tạo `router eigrp 100` với 2 lệnh `network`.',
    },
    {
      id: 't2',
      text: 'Khôi phục K-values mặc định trên **R3** để thiết lập láng giềng **R2–R3**.',
      checks: [
        { type: 'neighbor', device: 'R2', protocol: 'eigrp', neighbor: '10.0.23.2' },
        { type: 'neighbor', device: 'R3', protocol: 'eigrp', neighbor: '10.0.23.1' },
      ],
      hint: 'Trên R3 vào `router eigrp 100` gõ `no metric weights 0 1 1 1 0 0` (hoặc `metric weights 0 1 0 1 0 0`).',
    },
    {
      id: 't3',
      text: 'Xác minh bảng định tuyến EIGRP và ping thành công từ **R1** (`Loopback0`) tới **R3** (`10.3.3.3`).',
      checks: [
        { type: 'route', device: 'R1', prefix: '10.3.3.0/24', protocol: 'D' },
        { type: 'route', device: 'R3', prefix: '10.1.1.0/24', protocol: 'D' },
        { type: 'ping', device: 'R1', target: '10.3.3.3', source: 'Loopback0' },
      ],
      hint: 'Kiểm tra bằng `show ip route eigrp` và `ping 10.3.3.3 source Loopback0` từ R1.',
    },
  ],
  solution: {
    R1: `router eigrp 100
 no passive-interface GigabitEthernet0/0
!`,
    R2: `no router eigrp 200
!
router eigrp 100
 no auto-summary
 network 10.0.12.0 0.0.0.3
 network 10.0.23.0 0.0.0.3
!`,
    R3: `router eigrp 100
 no metric weights 0 1 1 1 0 0
!`,
  },
};
