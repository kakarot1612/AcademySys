export default {
  id: 'lab-secplus-ir-containment',
  exam: 'SECPLUS',
  topicId: 'secplus-incident-response',
  title: 'Ứng cứu sự cố (IR Containment): Cô lập máy nhiễm mã độc',
  difficulty: 'intermediate',
  minutes: 30,
  kind: 'troubleshoot',
  description: `## Tình huống khẩn cấp (Incident Response)
Hệ thống SIEM/IDS vừa phát cảnh báo mức **Critical**: máy trạm **Infected-PC** (\`192.168.10.66\`) trong mạng LAN bị nhiễm mã độc và đang kết nối ra máy chủ điều khiển **C2 (Command & Control)** tại IP \`198.51.100.99\` (trên router **ISP**). Trong khi đó, máy nhân viên hợp lệ **Legit-PC** (\`192.168.10.10\`) vẫn cần truy cập các dịch vụ hợp lệ ngoài Internet (ví dụ DNS \`8.8.8.8\`).

## Yêu cầu cô lập (Containment)
1. Tạo **Extended ACL** tên \`IR_CONTAIN\` trên router biên **Edge-R1**:
   - Chặn toàn bộ lưu lượng IP xuất phát từ máy nhiễm mã độc \`host 192.168.10.66\` đi bất cứ đâu (\`deny ip host 192.168.10.66 any\`).
   - Chặn toàn bộ lưu lượng IP từ mọi máy trong LAN tới máy chủ C2 \`host 198.51.100.99\` (\`deny ip any host 198.51.100.99\`).
   - Cho phép phần lưu lượng IP hợp lệ còn lại (\`permit ip any any\`).
2. Áp dụng ACL \`IR_CONTAIN\` theo chiều \`in\` trên cổng LAN \`GigabitEthernet0/0\` của **Edge-R1**, đồng thời bật chống giả mạo IP nguồn **uRPF** (\`ip verify unicast source reachable-via rx\`) trên \`GigabitEthernet0/0\`.
3. Xác minh hiệu quả cô lập:
   - **Infected-PC** KHÔNG thể ping \`198.51.100.99\` (C2) lẫn \`8.8.8.8\`.
   - **Legit-PC** KHÔNG thể ping máy chủ C2 \`198.51.100.99\`.
   - **Legit-PC** VẪN ping được dịch vụ hợp lệ \`8.8.8.8\`.`,
  topology: {
    nodes: [
      { id: 'Legit-PC', type: 'pc', x: 80, y: 90 },
      { id: 'Infected-PC', type: 'pc', x: 80, y: 240 },
      { id: 'SW1', type: 'switch', x: 220, y: 165 },
      { id: 'Edge-R1', type: 'router', x: 370, y: 165 },
      { id: 'ISP', type: 'router', x: 520, y: 165 },
    ],
    links: [
      { a: 'Legit-PC', ai: 'GigabitEthernet0/0', b: 'SW1', bi: 'GigabitEthernet0/1' },
      { a: 'Infected-PC', ai: 'GigabitEthernet0/0', b: 'SW1', bi: 'GigabitEthernet0/2' },
      { a: 'SW1', ai: 'GigabitEthernet0/0', b: 'Edge-R1', bi: 'GigabitEthernet0/0' },
      { a: 'Edge-R1', ai: 'GigabitEthernet0/1', b: 'ISP', bi: 'GigabitEthernet0/0' },
    ],
    notes: [
      { x: 80, y: 45, text: '192.168.10.10 (Clean)' },
      { x: 80, y: 290, text: '192.168.10.66 (Infected!)' },
      { x: 445, y: 120, text: '203.0.113.0/30' },
      { x: 520, y: 225, text: 'C2: 198.51.100.99 | Safe: 8.8.8.8' },
    ],
  },
  initialConfig: {
    'Legit-PC': `hostname Legit-PC
!
no ip routing
ip default-gateway 192.168.10.1
!
interface GigabitEthernet0/0
 ip address 192.168.10.10 255.255.255.0
 no shutdown
!`,
    'Infected-PC': `hostname Infected-PC
!
no ip routing
ip default-gateway 192.168.10.1
!
interface GigabitEthernet0/0
 ip address 192.168.10.66 255.255.255.0
 no shutdown
!`,
    SW1: `hostname SW1
!`,
    'Edge-R1': `hostname Edge-R1
!
interface GigabitEthernet0/0
 ip address 192.168.10.1 255.255.255.0
 no shutdown
!
interface GigabitEthernet0/1
 ip address 203.0.113.1 255.255.255.252
 no shutdown
!
ip route 0.0.0.0 0.0.0.0 203.0.113.2
!`,
    ISP: `hostname ISP
!
interface GigabitEthernet0/0
 ip address 203.0.113.2 255.255.255.252
 no shutdown
!
interface Loopback0
 description C2_Malware_Server
 ip address 198.51.100.99 255.255.255.255
!
interface Loopback1
 description Safe_Public_DNS
 ip address 8.8.8.8 255.255.255.255
!
ip route 192.168.10.0 255.255.255.0 203.0.113.1
!`,
  },
  tasks: [
    {
      id: 't1',
      text: 'Tạo Extended ACL `IR_CONTAIN` trên **Edge-R1** chặn `host 192.168.10.66`, chặn đích C2 `host 198.51.100.99`, và cho phép lưu lượng IP còn lại.',
      checks: [
        { type: 'config', device: 'Edge-R1', line: 'ip access-list extended IR_CONTAIN' },
        { type: 'config', device: 'Edge-R1', section: 'ip access-list extended IR_CONTAIN', line: 'deny ip host 192.168.10.66 any' },
        { type: 'config', device: 'Edge-R1', section: 'ip access-list extended IR_CONTAIN', line: 'deny ip any host 198.51.100.99' },
        { type: 'config', device: 'Edge-R1', section: 'ip access-list extended IR_CONTAIN', line: 'permit ip any any' },
      ],
      hint: 'Trên Edge-R1 gõ `ip access-list extended IR_CONTAIN`, rồi thêm lần lượt: `deny ip host 192.168.10.66 any`, `deny ip any host 198.51.100.99`, `permit ip any any`.',
    },
    {
      id: 't2',
      text: 'Áp dụng `IR_CONTAIN` chiều `in` và bật uRPF (`ip verify unicast source reachable-via rx`) trên `GigabitEthernet0/0` của **Edge-R1**.',
      checks: [
        { type: 'config', device: 'Edge-R1', section: 'interface GigabitEthernet0/0', line: 'ip access-group IR_CONTAIN in' },
        { type: 'config', device: 'Edge-R1', section: 'interface GigabitEthernet0/0', line: 'ip verify unicast source reachable-via rx' },
      ],
      hint: 'Vào `interface GigabitEthernet0/0` trên Edge-R1, gõ `ip access-group IR_CONTAIN in` và `ip verify unicast source reachable-via rx`.',
    },
    {
      id: 't3',
      text: 'Xác minh cô lập: **Infected-PC** bị chặn toàn bộ (`198.51.100.99` & `8.8.8.8`), **Legit-PC** bị chặn truy cập C2 (`198.51.100.99`) nhưng vẫn truy cập được `8.8.8.8`.',
      checks: [
        { type: 'ping', device: 'Infected-PC', target: '198.51.100.99', expect: false },
        { type: 'ping', device: 'Infected-PC', target: '8.8.8.8', expect: false },
        { type: 'ping', device: 'Legit-PC', target: '198.51.100.99', expect: false },
        { type: 'ping', device: 'Legit-PC', target: '8.8.8.8', expect: true },
      ],
      hint: 'Chạy `ping 198.51.100.99` và `ping 8.8.8.8` từ cả Infected-PC và Legit-PC để kiểm chứng.',
    },
  ],
  solution: {
    'Edge-R1': `ip access-list extended IR_CONTAIN
 deny ip host 192.168.10.66 any
 deny ip any host 198.51.100.99
 permit ip any any
!
interface GigabitEthernet0/0
 ip access-group IR_CONTAIN in
 ip verify unicast source reachable-via rx
!`,
  },
};
