export default {
  id: 'lab-tshoot-ospf',
  exam: 'ENARSI',
  topicId: 'enarsi-ospf',
  title: 'Troubleshooting OSPF Adjacency & Stub Area',
  difficulty: 'intermediate',
  minutes: 30,
  kind: 'troubleshoot',
  description: `## Bối cảnh
Hệ thống OSPF gồm 3 router **R1 — R2 — R3** (R1–R2 thuộc **Area 0**, R2–R3 thuộc **Area 1 Stub**) đang gặp sự cố: không có quan hệ láng giềng OSPF nào được thiết lập và **R1** không thể ping tới **R3 Loopback0** (\`10.3.3.3\`).

## Nhiệm vụ khắc phục sự cố
Kiểm tra cấu hình trên **R1**, **R2**, **R3** để tìm và sửa **3 lỗi OSPF**:
1. **Sai Area** giữa R1 và R2 trên đường link \`10.0.12.0/30\` (cần thuộc **Area 0**).
2. **Lệch Hello Interval** trên link giữa R2 và R3 (đưa về giá trị mặc định 10 giây).
3. **Thiếu cờ Stub Area** trên **R3** (Area 1 đã được cấu hình \`stub\` trên R2 nhưng chưa cấu hình trên R3).`,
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
      { x: 205, y: 105, text: 'Area 0 (10.0.12.0/30)' },
      { x: 395, y: 105, text: 'Area 1 Stub (10.0.23.0/30)' },
      { x: 110, y: 210, text: 'Lo0: 10.1.1.1/32' },
      { x: 490, y: 210, text: 'Lo0: 10.3.3.3/32' },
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
!
router ospf 1
 router-id 1.1.1.1
 network 10.1.1.1 0.0.0.0 area 0
 network 10.0.12.0 0.0.0.3 area 0
!`,
    R2: `hostname R2
!
interface GigabitEthernet0/0
 ip address 10.0.12.2 255.255.255.252
 no shutdown
!
interface GigabitEthernet0/1
 ip address 10.0.23.1 255.255.255.252
 ip ospf hello-interval 5
 no shutdown
!
router ospf 1
 router-id 2.2.2.2
 area 1 stub
 network 10.0.12.0 0.0.0.3 area 10
 network 10.0.23.0 0.0.0.3 area 1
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
 network 10.3.3.3 0.0.0.0 area 1
 network 10.0.23.0 0.0.0.3 area 1
!`,
  },
  tasks: [
    {
      id: 't1',
      text: 'Sửa lỗi **Area mismatch** giữa **R1** và **R2** để quan hệ láng giềng OSPF trên Area 0 lên trạng thái FULL.',
      checks: [
        { type: 'neighbor', device: 'R1', protocol: 'ospf', neighbor: '2.2.2.2' },
        { type: 'neighbor', device: 'R2', protocol: 'ospf', neighbor: '1.1.1.1' },
      ],
      hint: 'Kiểm tra `show running-config section ospf` trên R2: mạng `10.0.12.0 0.0.0.3` đang bị khai báo ở `area 10` thay vì `area 0`. Xóa dòng cũ (`no network 10.0.12.0 0.0.0.3 area 10`) và thêm `network 10.0.12.0 0.0.0.3 area 0`.',
    },
    {
      id: 't2',
      text: 'Sửa lỗi **Hello timer mismatch** trên `R2 Gi0/1` và cấu hình **Area 1 Stub** trên **R3** để quan hệ láng giềng R2–R3 lên trạng thái FULL.',
      checks: [
        { type: 'config', device: 'R2', section: 'interface GigabitEthernet0/1', line: 'ip ospf hello-interval 5', absent: true },
        { type: 'config', device: 'R3', section: 'router ospf 1', line: 'area 1 stub' },
        { type: 'neighbor', device: 'R2', protocol: 'ospf', neighbor: '3.3.3.3' },
        { type: 'neighbor', device: 'R3', protocol: 'ospf', neighbor: '2.2.2.2' },
      ],
      hint: 'Trên R2 vào `interface GigabitEthernet0/1` gõ `no ip ospf hello-interval 5`. Trên R3 vào `router ospf 1` gõ `area 1 stub`.',
    },
    {
      id: 't3',
      text: 'Xác minh **R1** học được route `10.3.3.3/32` (`O IA`), **R3** nhận được default route `0.0.0.0/0` (`O*IA`) của Stub Area, và ping thành công từ **R1** (`Loopback0`) tới `10.3.3.3`.',
      checks: [
        { type: 'route', device: 'R1', prefix: '10.3.3.3/32', protocol: 'O IA' },
        { type: 'route', device: 'R3', prefix: '0.0.0.0/0', protocol: 'O*IA' },
        { type: 'ping', device: 'R1', target: '10.3.3.3', source: 'Loopback0' },
      ],
      hint: 'Kiểm tra bằng `show ip route ospf` trên R1 và R3, sau đó `ping 10.3.3.3 source Loopback0` từ R1.',
    },
  ],
  solution: {
    R2: `interface GigabitEthernet0/1
 no ip ospf hello-interval 5
!
router ospf 1
 no network 10.0.12.0 0.0.0.3 area 10
 network 10.0.12.0 0.0.0.3 area 0
!`,
    R3: `router ospf 1
 area 1 stub
!`,
  },
};
