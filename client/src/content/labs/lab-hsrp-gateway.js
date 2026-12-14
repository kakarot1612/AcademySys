export default {
  id: 'lab-hsrp-gateway',
  exam: 'ENCOR',
  topicId: 'encor-ip-services',
  title: 'HSRP Active/Standby Gateway Redundancy',
  difficulty: 'intermediate',
  minutes: 25,
  kind: 'config',
  description: `## Bối cảnh
Mạng LAN \`10.10.10.0/24\` có hai gateway dự phòng là **R1** (\`10.10.10.1\`) và **R2** (\`10.10.10.2\`). **PC1** (\`10.10.10.10/24\`) đã được trỏ Default Gateway về Virtual IP \`10.10.10.254\`. Định tuyến OSPF giữa **R1**, **R2** và **R3** (Loopback0 \`3.3.3.3/32\`) đã được cấu hình sẵn.

## Yêu cầu
1. Trên **R1** (\`GigabitEthernet0/0\`), cấu hình **HSRP group 10** với:
   - Virtual IP \`10.10.10.254\`
   - \`priority 120\` và \`preempt\` để **R1** luôn là **Active Router**.
2. Trên **R2** (\`GigabitEthernet0/0\`), cấu hình **HSRP group 10** với Virtual IP \`10.10.10.254\` và \`preempt\` (priority mặc định 100 để làm **Standby Router**).
3. Xác minh **R1** ở trạng thái HSRP Active và **PC1** ping thành công tới **R3 Loopback0** (\`3.3.3.3\`).`,
  topology: {
    nodes: [
      { id: 'PC1', type: 'pc', x: 80, y: 170 },
      { id: 'SW1', type: 'switch', x: 210, y: 170 },
      { id: 'R1', type: 'router', x: 350, y: 90 },
      { id: 'R2', type: 'router', x: 350, y: 250 },
      { id: 'R3', type: 'router', x: 510, y: 170 },
    ],
    links: [
      { a: 'PC1', ai: 'GigabitEthernet0/0', b: 'SW1', bi: 'GigabitEthernet0/0' },
      { a: 'SW1', ai: 'GigabitEthernet0/1', b: 'R1', bi: 'GigabitEthernet0/0' },
      { a: 'SW1', ai: 'GigabitEthernet0/2', b: 'R2', bi: 'GigabitEthernet0/0' },
      { a: 'R1', ai: 'GigabitEthernet0/1', b: 'R3', bi: 'GigabitEthernet0/0' },
      { a: 'R2', ai: 'GigabitEthernet0/1', b: 'R3', bi: 'GigabitEthernet0/1' },
    ],
    notes: [
      { x: 245, y: 70, text: 'HSRP Group 10 VIP: 10.10.10.254' },
      { x: 350, y: 45, text: 'Active (Pri 120)' },
      { x: 350, y: 295, text: 'Standby (Pri 100)' },
      { x: 510, y: 230, text: 'Lo0: 3.3.3.3/32' },
    ],
  },
  initialConfig: {
    PC1: `hostname PC1
!
no ip routing
ip default-gateway 10.10.10.254
!
interface GigabitEthernet0/0
 ip address 10.10.10.10 255.255.255.0
 no shutdown
!`,
    SW1: `hostname SW1
!`,
    R1: `hostname R1
!
interface GigabitEthernet0/0
 ip address 10.10.10.1 255.255.255.0
 no shutdown
!
interface GigabitEthernet0/1
 ip address 10.0.13.1 255.255.255.252
 no shutdown
!
router ospf 1
 router-id 1.1.1.1
 network 10.10.10.0 0.0.0.255 area 0
 network 10.0.13.0 0.0.0.3 area 0
!`,
    R2: `hostname R2
!
interface GigabitEthernet0/0
 ip address 10.10.10.2 255.255.255.0
 no shutdown
!
interface GigabitEthernet0/1
 ip address 10.0.23.1 255.255.255.252
 no shutdown
!
router ospf 1
 router-id 2.2.2.2
 network 10.10.10.0 0.0.0.255 area 0
 network 10.0.23.0 0.0.0.3 area 0
!`,
    R3: `hostname R3
!
interface Loopback0
 ip address 3.3.3.3 255.255.255.255
!
interface GigabitEthernet0/0
 ip address 10.0.13.2 255.255.255.252
 no shutdown
!
interface GigabitEthernet0/1
 ip address 10.0.23.2 255.255.255.252
 no shutdown
!
router ospf 1
 router-id 3.3.3.3
 network 3.3.3.3 0.0.0.0 area 0
 network 10.0.13.0 0.0.0.3 area 0
 network 10.0.23.0 0.0.0.3 area 0
!`,
  },
  tasks: [
    {
      id: 't1',
      text: 'Cấu hình HSRP group 10 trên **R1** (`GigabitEthernet0/0`): VIP `10.10.10.254`, `priority 120`, và `preempt`.',
      checks: [
        { type: 'config', device: 'R1', section: 'interface GigabitEthernet0/0', line: 'standby 10 ip 10.10.10.254' },
        { type: 'config', device: 'R1', section: 'interface GigabitEthernet0/0', line: 'standby 10 priority 120' },
        { type: 'config', device: 'R1', section: 'interface GigabitEthernet0/0', line: 'standby 10 preempt' },
      ],
      hint: 'Trên R1 vào `interface GigabitEthernet0/0`: `standby 10 ip 10.10.10.254`, `standby 10 priority 120`, `standby 10 preempt`.',
    },
    {
      id: 't2',
      text: 'Cấu hình HSRP group 10 trên **R2** (`GigabitEthernet0/0`): VIP `10.10.10.254` và `preempt` (để làm Standby).',
      checks: [
        { type: 'config', device: 'R2', section: 'interface GigabitEthernet0/0', line: 'standby 10 ip 10.10.10.254' },
        { type: 'config', device: 'R2', section: 'interface GigabitEthernet0/0', line: 'standby 10 preempt' },
      ],
      hint: 'Trên R2 vào `interface GigabitEthernet0/0`: `standby 10 ip 10.10.10.254` và `standby 10 preempt`.',
    },
    {
      id: 't3',
      text: 'Xác minh **R1** được bầu làm HSRP Active cho group 10 và **PC1** ping được tới **R3 Loopback0** (`3.3.3.3`).',
      checks: [
        { type: 'hsrp-active', device: 'R1', group: 10, vlanIf: 'GigabitEthernet0/0' },
        { type: 'ping', device: 'PC1', target: '3.3.3.3' },
      ],
      hint: 'Kiểm tra bằng `show standby brief` trên R1/R2 và `ping 3.3.3.3` từ PC1.',
    },
  ],
  solution: {
    R1: `interface GigabitEthernet0/0
 standby 10 ip 10.10.10.254
 standby 10 priority 120
 standby 10 preempt
!`,
    R2: `interface GigabitEthernet0/0
 standby 10 ip 10.10.10.254
 standby 10 preempt
!`,
  },
};
