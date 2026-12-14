export default {
  id: 'lab-vlan-trunk-roas',
  exam: 'ENCOR',
  topicId: 'encor-vlan-trunk',
  title: 'VLAN, 802.1Q Trunk & Router-on-a-Stick',
  difficulty: 'basic',
  minutes: 25,
  kind: 'config',
  description: `## Bối cảnh
Doanh nghiệp cần tách mạng nội bộ thành 2 VLAN độc lập (**VLAN 10 – SALES** và **VLAN 20 – IT**) trên switch **SW1**, đồng thời cấu hình định tuyến liên VLAN (Inter-VLAN Routing) theo mô hình **Router-on-a-Stick (ROAS)** trên router **R1**.

## Bảng địa chỉ IP
| Thiết bị | Interface | VLAN | IP Address / Mask | Default Gateway |
|---|---|---|---|---|
| **R1** | Gi0/0.10 | 10 | 192.168.10.1 /24 | — |
| **R1** | Gi0/0.20 | 20 | 192.168.20.1 /24 | — |
| **PC1** | Gi0/0 | 10 | 192.168.10.10 /24 | 192.168.10.1 |
| **PC2** | Gi0/0 | 20 | 192.168.20.10 /24 | 192.168.20.1 |

## Yêu cầu
1. Tạo VLAN 10 (\`SALES\`) và VLAN 20 (\`IT\`) trên **SW1**.
2. Gán cổng access \`Gi0/1\` vào VLAN 10 và \`Gi0/2\` vào VLAN 20 trên **SW1**.
3. Cấu hình cổng \`Gi0/0\` trên **SW1** làm đường 802.1Q trunk cho phép VLAN 10 và 20.
4. Cấu hình subinterface \`Gi0/0.10\` và \`Gi0/0.20\` trên **R1** để định tuyến giữa 2 VLAN và kiểm tra ping từ **PC1** sang **PC2**.`,
  topology: {
    nodes: [
      { id: 'R1', type: 'router', x: 300, y: 60 },
      { id: 'SW1', type: 'switch', x: 300, y: 190 },
      { id: 'PC1', type: 'pc', x: 140, y: 310 },
      { id: 'PC2', type: 'pc', x: 460, y: 310 },
    ],
    links: [
      { a: 'R1', ai: 'GigabitEthernet0/0', b: 'SW1', bi: 'GigabitEthernet0/0' },
      { a: 'SW1', ai: 'GigabitEthernet0/1', b: 'PC1', bi: 'GigabitEthernet0/0' },
      { a: 'SW1', ai: 'GigabitEthernet0/2', b: 'PC2', bi: 'GigabitEthernet0/0' },
    ],
    notes: [
      { x: 345, y: 120, text: '802.1Q Trunk (VLAN 10, 20)' },
      { x: 110, y: 250, text: 'VLAN 10 (192.168.10.0/24)' },
      { x: 430, y: 250, text: 'VLAN 20 (192.168.20.0/24)' },
    ],
  },
  initialConfig: {
    R1: `hostname R1
!
interface GigabitEthernet0/0
 no ip address
 shutdown
!`,
    SW1: `hostname SW1
!`,
    PC1: `hostname PC1
!
no ip routing
ip default-gateway 192.168.10.1
!
interface GigabitEthernet0/0
 ip address 192.168.10.10 255.255.255.0
 no shutdown
!`,
    PC2: `hostname PC2
!
no ip routing
ip default-gateway 192.168.20.1
!
interface GigabitEthernet0/0
 ip address 192.168.20.10 255.255.255.0
 no shutdown
!`,
  },
  tasks: [
    {
      id: 't1',
      text: 'Tạo **VLAN 10** (tên `SALES`) và **VLAN 20** (tên `IT`) trên **SW1**.',
      checks: [
        { type: 'vlan', device: 'SW1', vlan: 10, name: 'SALES' },
        { type: 'vlan', device: 'SW1', vlan: 20, name: 'IT' },
      ],
      hint: 'Trên SW1 vào global config: `vlan 10` -> `name SALES`, tương tự với `vlan 20` -> `name IT`.',
    },
    {
      id: 't2',
      text: 'Cấu hình access port trên **SW1**: `GigabitEthernet0/1` thuộc VLAN 10 và `GigabitEthernet0/2` thuộc VLAN 20.',
      checks: [
        { type: 'config', device: 'SW1', section: 'interface GigabitEthernet0/1', line: 'switchport mode access' },
        { type: 'config', device: 'SW1', section: 'interface GigabitEthernet0/1', line: 'switchport access vlan 10' },
        { type: 'config', device: 'SW1', section: 'interface GigabitEthernet0/2', line: 'switchport mode access' },
        { type: 'config', device: 'SW1', section: 'interface GigabitEthernet0/2', line: 'switchport access vlan 20' },
      ],
      hint: 'Trong từng interface: `switchport mode access` và `switchport access vlan <id>`.',
    },
    {
      id: 't3',
      text: 'Cấu hình `GigabitEthernet0/0` trên **SW1** làm đường trunk 802.1Q cho phép VLAN 10 và 20.',
      checks: [
        { type: 'trunk', device: 'SW1', name: 'GigabitEthernet0/0', allowed: [10, 20] },
      ],
      hint: 'Trên SW1 `interface GigabitEthernet0/0`: `switchport trunk encapsulation dot1q`, `switchport mode trunk`, `switchport trunk allowed vlan 10,20`.',
    },
    {
      id: 't4',
      text: 'Bật cổng vật lý `Gi0/0` và tạo 2 subinterface `Gi0/0.10` (`192.168.10.1/24`) và `Gi0/0.20` (`192.168.20.1/24`) trên **R1** với `encapsulation dot1Q`.',
      checks: [
        { type: 'interface', device: 'R1', name: 'GigabitEthernet0/0', status: 'up' },
        { type: 'interface', device: 'R1', name: 'GigabitEthernet0/0.10', status: 'up' },
        { type: 'interface', device: 'R1', name: 'GigabitEthernet0/0.20', status: 'up' },
        { type: 'route', device: 'R1', prefix: '192.168.10.0/24', protocol: 'C' },
        { type: 'route', device: 'R1', prefix: '192.168.20.0/24', protocol: 'C' },
      ],
      hint: 'Nhớ `no shutdown` trên `GigabitEthernet0/0`, sau đó vào `interface GigabitEthernet0/0.10` cấu hình `encapsulation dot1Q 10` và `ip address 192.168.10.1 255.255.255.0`.',
    },
    {
      id: 't5',
      text: 'Kiểm tra kết nối Inter-VLAN: **PC1** ping thành công tới **PC2** (`192.168.20.10`).',
      checks: [
        { type: 'ping', device: 'PC1', target: '192.168.20.10' },
        { type: 'ping', device: 'PC2', target: '192.168.10.10' },
      ],
      hint: 'Kiểm tra bằng `show interfaces trunk` trên SW1, `show ip interface brief` trên R1, và `ping 192.168.20.10` từ PC1.',
    },
  ],
  solution: {
    SW1: `vlan 10
 name SALES
!
vlan 20
 name IT
!
interface GigabitEthernet0/0
 switchport trunk encapsulation dot1q
 switchport mode trunk
 switchport trunk allowed vlan 10,20
!
interface GigabitEthernet0/1
 switchport mode access
 switchport access vlan 10
!
interface GigabitEthernet0/2
 switchport mode access
 switchport access vlan 20
!`,
    R1: `interface GigabitEthernet0/0
 no shutdown
!
interface GigabitEthernet0/0.10
 encapsulation dot1Q 10
 ip address 192.168.10.1 255.255.255.0
!
interface GigabitEthernet0/0.20
 encapsulation dot1Q 20
 ip address 192.168.20.1 255.255.255.0
!`,
  },
};
