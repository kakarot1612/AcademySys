export default {
  id: 'lab-bgp-ebgp-ibgp',
  exam: 'ENARSI',
  topicId: 'enarsi-bgp',
  title: 'eBGP, iBGP Loopback Peering & Next-Hop-Self',
  difficulty: 'advanced',
  minutes: 35,
  kind: 'config',
  description: `## Bối cảnh
**R1** (AS \`65001\`) kết nối **eBGP** tới **R2** (AS \`65002\`). Bên trong AS \`65002\`, **R2** và **R3** đã chạy sẵn **OSPF** để thông tuyến Loopback0 (\`2.2.2.2/32\` và \`3.3.3.3/32\`).

## Yêu cầu
1. Cấu hình phiên **eBGP** giữa **R1** (\`10.0.12.1\`, AS \`65001\`) và **R2** (\`10.0.12.2\`, AS \`65002\`).
2. Quảng bá mạng Loopback0 \`10.1.1.0/24\` trên **R1** vào BGP.
3. Cấu hình phiên **iBGP** giữa **R2** (\`2.2.2.2\`) và **R3** (\`3.3.3.3\`) bằng địa chỉ Loopback0 (\`update-source Loopback0\`).
4. Quảng bá mạng \`10.3.3.0/24\` (Loopback1 trên **R3**) vào BGP để đảm bảo tuyến quay về.
5. Cấu hình \`next-hop-self\` trên **R2** hướng về **R3** (\`3.3.3.3\`) để **R3** có thể phân giải next-hop cho tiền tố \`10.1.1.0/24\` của **R1** và ping thành công.`,
  topology: {
    nodes: [
      { id: 'R1', type: 'router', x: 100, y: 150 },
      { id: 'R2', type: 'router', x: 300, y: 150 },
      { id: 'R3', type: 'router', x: 500, y: 150 },
    ],
    links: [
      { a: 'R1', ai: 'GigabitEthernet0/0', b: 'R2', bi: 'GigabitEthernet0/0' },
      { a: 'R2', ai: 'GigabitEthernet0/1', b: 'R3', bi: 'GigabitEthernet0/0' },
    ],
    notes: [
      { x: 100, y: 95, text: 'AS 65001 (Lo0: 10.1.1.1/24)' },
      { x: 200, y: 195, text: 'eBGP 10.0.12.0/30' },
      { x: 400, y: 95, text: 'AS 65002 (OSPF + iBGP Lo0)' },
      { x: 400, y: 195, text: '10.0.23.0/30' },
      { x: 500, y: 215, text: 'Lo0: 3.3.3.3/32, Lo1: 10.3.3.1/24' },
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
!`,
    R2: `hostname R2
!
interface Loopback0
 ip address 2.2.2.2 255.255.255.255
!
interface GigabitEthernet0/0
 ip address 10.0.12.2 255.255.255.252
 no shutdown
!
interface GigabitEthernet0/1
 ip address 10.0.23.1 255.255.255.252
 no shutdown
!
router ospf 1
 router-id 2.2.2.2
 network 2.2.2.2 0.0.0.0 area 0
 network 10.0.23.0 0.0.0.3 area 0
!`,
    R3: `hostname R3
!
interface Loopback0
 ip address 3.3.3.3 255.255.255.255
!
interface Loopback1
 ip address 10.3.3.1 255.255.255.0
!
interface GigabitEthernet0/0
 ip address 10.0.23.2 255.255.255.252
 no shutdown
!
router ospf 1
 router-id 3.3.3.3
 network 3.3.3.3 0.0.0.0 area 0
 network 10.0.23.0 0.0.0.3 area 0
!`,
  },
  tasks: [
    {
      id: 't1',
      text: 'Thiết lập phiên **eBGP** giữa **R1** (AS 65001) và **R2** (AS 65002), đồng thời quảng bá `10.1.1.0/24` trên **R1**.',
      checks: [
        { type: 'neighbor', device: 'R1', protocol: 'bgp', neighbor: '10.0.12.2', state: 'Established' },
        { type: 'neighbor', device: 'R2', protocol: 'bgp', neighbor: '10.0.12.1', state: 'Established' },
        { type: 'route', device: 'R2', prefix: '10.1.1.0/24', protocol: 'B' },
      ],
      hint: 'Trên R1: `router bgp 65001`, `neighbor 10.0.12.2 remote-as 65002`, `network 10.1.1.0 mask 255.255.255.0`. Trên R2: `router bgp 65002`, `neighbor 10.0.12.1 remote-as 65001`.',
    },
    {
      id: 't2',
      text: 'Thiết lập phiên **iBGP** giữa **R2** (`2.2.2.2`) và **R3** (`3.3.3.3`) sử dụng `update-source Loopback0`, và quảng bá `10.3.3.0/24` trên **R3**.',
      checks: [
        { type: 'neighbor', device: 'R2', protocol: 'bgp', neighbor: '3.3.3.3', state: 'Established' },
        { type: 'neighbor', device: 'R3', protocol: 'bgp', neighbor: '2.2.2.2', state: 'Established' },
        { type: 'route', device: 'R1', prefix: '10.3.3.0/24', protocol: 'B' },
      ],
      hint: 'Trên R2: `neighbor 3.3.3.3 remote-as 65002` và `neighbor 3.3.3.3 update-source Loopback0`. Trên R3 tương tự với `2.2.2.2` và thêm `network 10.3.3.0 mask 255.255.255.0`.',
    },
    {
      id: 't3',
      text: 'Cấu hình `neighbor 3.3.3.3 next-hop-self` trên **R2** để **R3** cài đặt route `10.1.1.0/24` qua `2.2.2.2` và ping thành công tới **R1 Loopback0** (`10.1.1.1`) từ `Loopback1`.',
      checks: [
        { type: 'config', device: 'R2', section: 'router bgp 65002', line: 'neighbor 3.3.3.3 next-hop-self' },
        { type: 'route', device: 'R3', prefix: '10.1.1.0/24', protocol: 'B', nexthop: '2.2.2.2' },
        { type: 'ping', device: 'R3', target: '10.1.1.1', source: 'Loopback1' },
      ],
      hint: 'Trong `router bgp 65002` trên R2 thêm `neighbor 3.3.3.3 next-hop-self`. Kiểm tra bằng `show ip bgp` và `ping 10.1.1.1 source Loopback1` trên R3.',
    },
  ],
  solution: {
    R1: `router bgp 65001
 bgp router-id 1.1.1.1
 neighbor 10.0.12.2 remote-as 65002
 network 10.1.1.0 mask 255.255.255.0
!`,
    R2: `router bgp 65002
 bgp router-id 2.2.2.2
 neighbor 10.0.12.1 remote-as 65001
 neighbor 3.3.3.3 remote-as 65002
 neighbor 3.3.3.3 update-source Loopback0
 neighbor 3.3.3.3 next-hop-self
!`,
    R3: `router bgp 65002
 bgp router-id 3.3.3.3
 neighbor 2.2.2.2 remote-as 65002
 neighbor 2.2.2.2 update-source Loopback0
 network 10.3.3.0 mask 255.255.255.0
!`,
  },
};
