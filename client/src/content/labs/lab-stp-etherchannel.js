export default {
  id: 'lab-stp-etherchannel',
  exam: 'ENCOR',
  topicId: 'encor-stp',
  title: 'STP Root Bridge & LACP EtherChannel',
  difficulty: 'intermediate',
  minutes: 30,
  kind: 'config',
  description: `## Bối cảnh
Hệ thống chuyển mạch gồm 3 switch **SW1**, **SW2**, **SW3** kết nối theo mô hình tam giác với **2 đường link song song** giữa **SW1** và **SW2** (\`Gi0/0\` và \`Gi0/1\`). Hiện tại **SW3** đang vô tình trở thành Root Bridge cho cả VLAN 10 và VLAN 20, gây tối ưu kém.

## Yêu cầu
1. Gom 2 cổng \`Gi0/0\` và \`Gi0/1\` giữa **SW1** và **SW2** thành **LACP EtherChannel** (\`Port-channel1\`, mode \`active\`) và cấu hình \`Port-channel1\` làm đường trunk.
2. Cấu hình các đường trunk còn lại giữa **SW1–SW3** (\`Gi0/2\`–\`Gi0/0\`) và **SW2–SW3** (\`Gi0/2\`–\`Gi0/1\`).
3. Phân tải Spanning Tree (Rapid-PVST+):
   - **SW1** làm Root Bridge cho **VLAN 10** (\`priority 4096\` hoặc \`root primary\`).
   - **SW2** làm Root Bridge cho **VLAN 20** (\`priority 4096\` hoặc \`root primary\`).
4. Bật **PortFast** và **BPDU Guard** trên cổng access \`Gi0/3\` của **SW3** (kết nối tới **PC1**, VLAN 10).`,
  topology: {
    nodes: [
      { id: 'SW3', type: 'switch', x: 300, y: 220 },
      { id: 'SW1', type: 'switch', x: 140, y: 80 },
      { id: 'SW2', type: 'switch', x: 460, y: 80 },
      { id: 'PC1', type: 'pc', x: 300, y: 340 },
    ],
    links: [
      { a: 'SW1', ai: 'GigabitEthernet0/0', b: 'SW2', bi: 'GigabitEthernet0/0' },
      { a: 'SW1', ai: 'GigabitEthernet0/1', b: 'SW2', bi: 'GigabitEthernet0/1' },
      { a: 'SW1', ai: 'GigabitEthernet0/2', b: 'SW3', bi: 'GigabitEthernet0/0' },
      { a: 'SW2', ai: 'GigabitEthernet0/2', b: 'SW3', bi: 'GigabitEthernet0/1' },
      { a: 'SW3', ai: 'GigabitEthernet0/3', b: 'PC1', bi: 'GigabitEthernet0/0' },
    ],
    notes: [
      { x: 300, y: 45, text: 'Po1 (LACP Trunk)' },
      { x: 115, y: 35, text: 'Root VLAN 10' },
      { x: 485, y: 35, text: 'Root VLAN 20' },
      { x: 360, y: 280, text: 'PortFast + BPDU Guard' },
    ],
  },
  initialConfig: {
    SW1: `hostname SW1
!
spanning-tree mode rapid-pvst
!
vlan 10
 name USERS
!
vlan 20
 name SERVERS
!`,
    SW2: `hostname SW2
!
spanning-tree mode rapid-pvst
!
vlan 10
 name USERS
!
vlan 20
 name SERVERS
!`,
    SW3: `hostname SW3
!
spanning-tree mode rapid-pvst
!
vlan 10
 name USERS
!
vlan 20
 name SERVERS
!
interface GigabitEthernet0/3
 switchport mode access
 switchport access vlan 10
!`,
    PC1: `hostname PC1
!
no ip routing
!
interface GigabitEthernet0/0
 ip address 10.10.10.10 255.255.255.0
 no shutdown
!`,
  },
  tasks: [
    {
      id: 't1',
      text: 'Cấu hình LACP EtherChannel (`channel-group 1 mode active`) trên `Gi0/0` và `Gi0/1` của cả **SW1** và **SW2**, sau đó bật trunk trên `Port-channel1`.',
      checks: [
        { type: 'interface', device: 'SW1', name: 'Port-channel1', status: 'up' },
        { type: 'interface', device: 'SW2', name: 'Port-channel1', status: 'up' },
        { type: 'trunk', device: 'SW1', name: 'Port-channel1' },
        { type: 'trunk', device: 'SW2', name: 'Port-channel1' },
      ],
      hint: 'Dùng `interface range GigabitEthernet0/0 - 1` -> `channel-group 1 mode active`, sau đó vào `interface Port-channel1` cấu hình `switchport mode trunk`.',
    },
    {
      id: 't2',
      text: 'Cấu hình các đường kết nối xuống **SW3** (`SW1 Gi0/2`, `SW2 Gi0/2`, `SW3 Gi0/0`, `SW3 Gi0/1`) ở chế độ trunk.',
      checks: [
        { type: 'trunk', device: 'SW1', name: 'GigabitEthernet0/2' },
        { type: 'trunk', device: 'SW2', name: 'GigabitEthernet0/2' },
        { type: 'trunk', device: 'SW3', name: 'GigabitEthernet0/0' },
        { type: 'trunk', device: 'SW3', name: 'GigabitEthernet0/1' },
      ],
      hint: 'Vào từng cổng uplink giữa SW1/SW2 với SW3 và gõ `switchport mode trunk`.',
    },
    {
      id: 't3',
      text: 'Cấu hình STP Root Bridge: **SW1** là Root cho **VLAN 10** và **SW2** là Root cho **VLAN 20**.',
      checks: [
        { type: 'stp-root', device: 'SW1', vlan: 10 },
        { type: 'stp-root', device: 'SW2', vlan: 20 },
      ],
      hint: 'Trên SW1: `spanning-tree vlan 10 root primary` (hoặc `priority 4096`). Trên SW2: `spanning-tree vlan 20 root primary`. Kiểm tra bằng `show spanning-tree`.',
    },
    {
      id: 't4',
      text: 'Bật **PortFast** và **BPDU Guard** trên cổng access `GigabitEthernet0/3` của **SW3**.',
      checks: [
        { type: 'config', device: 'SW3', section: 'interface GigabitEthernet0/3', line: 'spanning-tree portfast' },
        { type: 'config', device: 'SW3', section: 'interface GigabitEthernet0/3', line: 'spanning-tree bpduguard enable' },
      ],
      hint: 'Trên SW3 vào `interface GigabitEthernet0/3`: gõ `spanning-tree portfast` và `spanning-tree bpduguard enable`.',
    },
  ],
  solution: {
    SW1: `spanning-tree vlan 10 root primary
!
interface GigabitEthernet0/0
 channel-group 1 mode active
!
interface GigabitEthernet0/1
 channel-group 1 mode active
!
interface Port-channel1
 switchport trunk encapsulation dot1q
 switchport mode trunk
!
interface GigabitEthernet0/2
 switchport trunk encapsulation dot1q
 switchport mode trunk
!`,
    SW2: `spanning-tree vlan 20 root primary
!
interface GigabitEthernet0/0
 channel-group 1 mode active
!
interface GigabitEthernet0/1
 channel-group 1 mode active
!
interface Port-channel1
 switchport trunk encapsulation dot1q
 switchport mode trunk
!
interface GigabitEthernet0/2
 switchport trunk encapsulation dot1q
 switchport mode trunk
!`,
    SW3: `interface GigabitEthernet0/0
 switchport trunk encapsulation dot1q
 switchport mode trunk
!
interface GigabitEthernet0/1
 switchport trunk encapsulation dot1q
 switchport mode trunk
!
interface GigabitEthernet0/3
 spanning-tree portfast
 spanning-tree bpduguard enable
!`,
  },
};
