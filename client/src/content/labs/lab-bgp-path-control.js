export default {
  id: 'lab-bgp-path-control',
  exam: 'ENARSI',
  topicId: 'enarsi-bgp',
  title: 'BGP Local Preference & AS-Path Prepending',
  difficulty: 'advanced',
  minutes: 35,
  kind: 'config',
  description: `## Bối cảnh
**R1** (AS \`65001\`) kết nối dự phòng (dual-homed) qua hai nhà cung cấp **R2** (AS \`65002\`) và **R3** (AS \`65003\`) để tới đích **R4** (AS \`65004\`, quảng bá \`10.4.4.0/24\`). Tất cả các phiên eBGP đã được thiết lập sẵn.
Hiện tại, do Router-ID của **R3** (\`1.0.0.3\`) nhỏ hơn **R2** (\`2.2.2.2\`), cả hai chiều lưu lượng giữa **R1** và **R4** đang đi qua **R3**.

## Yêu cầu
1. **Điều khiển chiều đi (Outbound từ AS 65001)** bằng **Local Preference**:
   - Tạo \`ip prefix-list NET_R4 permit 10.4.4.0/24\` trên **R1**.
   - Tạo \`route-map PREFER_R2\` đặt \`local-preference 200\` cho tiền tố khớp \`NET_R4\` (và cho phép các tiền tố khác ở sequence 20).
   - Áp dụng \`route-map PREFER_R2 in\` cho neighbor **R2** (\`10.0.12.2\`) để **R1** chọn **R2** làm đường chính tới \`10.4.4.0/24\`.
2. **Điều khiển chiều về (Inbound vào AS 65001)** bằng **AS-Path Prepending**:
   - Tạo \`route-map PREPEND_R3\` trên **R1** với \`set as-path prepend 65001 65001\`.
   - Áp dụng \`route-map PREPEND_R3 out\` hướng tới **R3** (\`10.0.13.3\`) để **R4** ưu tiên đường qua **R2** (\`10.0.24.2\`) khi đi về \`10.1.1.0/24\`.`,
  topology: {
    nodes: [
      { id: 'R1', type: 'router', x: 100, y: 165 },
      { id: 'R2', type: 'router', x: 300, y: 75 },
      { id: 'R3', type: 'router', x: 300, y: 255 },
      { id: 'R4', type: 'router', x: 500, y: 165 },
    ],
    links: [
      { a: 'R1', ai: 'GigabitEthernet0/0', b: 'R2', bi: 'GigabitEthernet0/0' },
      { a: 'R1', ai: 'GigabitEthernet0/1', b: 'R3', bi: 'GigabitEthernet0/0' },
      { a: 'R2', ai: 'GigabitEthernet0/1', b: 'R4', bi: 'GigabitEthernet0/0' },
      { a: 'R3', ai: 'GigabitEthernet0/1', b: 'R4', bi: 'GigabitEthernet0/1' },
    ],
    notes: [
      { x: 100, y: 110, text: 'AS 65001 (10.1.1.0/24)' },
      { x: 300, y: 30, text: 'AS 65002 (Đường chính)' },
      { x: 300, y: 305, text: 'AS 65003 (Dự phòng)' },
      { x: 500, y: 110, text: 'AS 65004 (10.4.4.0/24)' },
    ],
  },
  initialConfig: {
    R1: `hostname R1
!
interface Loopback0
 ip address 10.1.1.1 255.255.255.0
!
interface GigabitEthernet0/0
 ip address 10.0.12.1 255.255.255.0
 no shutdown
!
interface GigabitEthernet0/1
 ip address 10.0.13.1 255.255.255.0
 no shutdown
!
router bgp 65001
 bgp router-id 1.1.1.1
 neighbor 10.0.12.2 remote-as 65002
 neighbor 10.0.13.3 remote-as 65003
 network 10.1.1.0 mask 255.255.255.0
!`,
    R2: `hostname R2
!
interface GigabitEthernet0/0
 ip address 10.0.12.2 255.255.255.0
 no shutdown
!
interface GigabitEthernet0/1
 ip address 10.0.24.2 255.255.255.0
 no shutdown
!
router bgp 65002
 bgp router-id 2.2.2.2
 neighbor 10.0.12.1 remote-as 65001
 neighbor 10.0.24.4 remote-as 65004
!`,
    R3: `hostname R3
!
interface GigabitEthernet0/0
 ip address 10.0.13.3 255.255.255.0
 no shutdown
!
interface GigabitEthernet0/1
 ip address 10.0.34.3 255.255.255.0
 no shutdown
!
router bgp 65003
 bgp router-id 1.0.0.3
 neighbor 10.0.13.1 remote-as 65001
 neighbor 10.0.34.4 remote-as 65004
!`,
    R4: `hostname R4
!
interface Loopback0
 ip address 10.4.4.4 255.255.255.0
!
interface GigabitEthernet0/0
 ip address 10.0.24.4 255.255.255.0
 no shutdown
!
interface GigabitEthernet0/1
 ip address 10.0.34.4 255.255.255.0
 no shutdown
!
router bgp 65004
 bgp router-id 4.4.4.4
 neighbor 10.0.24.2 remote-as 65002
 neighbor 10.0.34.3 remote-as 65003
 network 10.4.4.0 mask 255.255.255.0
!`,
  },
  tasks: [
    {
      id: 't1',
      text: 'Trên **R1**, tạo `ip prefix-list NET_R4 permit 10.4.4.0/24` và `route-map PREFER_R2` đặt `local-preference 200` cho `NET_R4`, sau đó áp chiều `in` cho neighbor **R2** (`10.0.12.2`).',
      checks: [
        { type: 'config', device: 'R1', line: 'ip prefix-list NET_R4 permit 10.4.4.0/24' },
        { type: 'config', device: 'R1', section: 'route-map PREFER_R2 permit 10', line: 'set local-preference 200' },
        { type: 'config', device: 'R1', section: 'router bgp 65001', line: 'neighbor 10.0.12.2 route-map PREFER_R2 in' },
      ],
      hint: 'Tạo prefix-list và route-map (nhớ thêm `route-map PREFER_R2 permit 20`), rồi vào `router bgp 65001` gõ `neighbor 10.0.12.2 route-map PREFER_R2 in`.',
    },
    {
      id: 't2',
      text: 'Xác minh trên **R1** đường tốt nhất tới `10.4.4.0/24` đi qua **R2** (`10.0.12.2`).',
      checks: [
        { type: 'route', device: 'R1', prefix: '10.4.4.0/24', protocol: 'B', nexthop: '10.0.12.2' },
      ],
      hint: 'Kiểm tra bằng `show ip bgp` và `show ip route bgp` trên R1.',
    },
    {
      id: 't3',
      text: 'Trên **R1**, tạo `route-map PREPEND_R3` thực hiện `set as-path prepend 65001 65001` và áp chiều `out` cho neighbor **R3** (`10.0.13.3`) để **R4** chọn **R2** (`10.0.24.2`) khi đi về `10.1.1.0/24`.',
      checks: [
        { type: 'config', device: 'R1', section: 'route-map PREPEND_R3 permit 10', line: '/^set as-path prepend 65001/' },
        { type: 'config', device: 'R1', section: 'router bgp 65001', line: 'neighbor 10.0.13.3 route-map PREPEND_R3 out' },
        { type: 'route', device: 'R4', prefix: '10.1.1.0/24', protocol: 'B', nexthop: '10.0.24.2' },
        { type: 'ping', device: 'R1', target: '10.4.4.4', source: 'Loopback0' },
      ],
      hint: 'Tạo `route-map PREPEND_R3 permit 10` -> `set as-path prepend 65001 65001`, sau đó trong `router bgp 65001` gõ `neighbor 10.0.13.3 route-map PREPEND_R3 out`.',
    },
  ],
  solution: {
    R1: `ip prefix-list NET_R4 permit 10.4.4.0/24
!
route-map PREFER_R2 permit 10
 match ip address prefix-list NET_R4
 set local-preference 200
!
route-map PREFER_R2 permit 20
!
route-map PREPEND_R3 permit 10
 set as-path prepend 65001 65001
!
router bgp 65001
 neighbor 10.0.12.2 route-map PREFER_R2 in
 neighbor 10.0.13.3 route-map PREPEND_R3 out
!`,
  },
};
