export default {
  id: 'lab-acl-nat',
  exam: 'ENCOR',
  topicId: 'encor-security',
  title: 'Extended ACL & PAT Overload',
  difficulty: 'intermediate',
  minutes: 30,
  kind: 'config',
  description: `## Bối cảnh
Mạng văn phòng \`192.168.10.0/24\` gồm **PC1** (\`192.168.10.10\`) và **PC2** (\`192.168.10.20\`) kết nối ra Internet (**ISP** \`203.0.113.2\`) qua router biên **R1**. Hiện tại ISP không có route quay về mạng private \`192.168.10.0/24\`, nên các máy nội bộ chưa truy cập được ra ngoài.

## Yêu cầu
1. Cấu hình **PAT (NAT Overload)** trên **R1**:
   - Đánh dấu \`Gi0/0\` là \`ip nat inside\` và \`Gi0/1\` là \`ip nat outside\`.
   - Tạo Standard ACL \`1\` cho phép mạng \`192.168.10.0/24\`.
   - Bật NAT overload dùng cổng \`GigabitEthernet0/1\`.
2. Cấu hình **Extended ACL** tên \`BLOCK_PC2\` trên **R1** và áp dụng chiều \`in\` trên \`Gi0/0\`:
   - Chặn **PC2** (\`192.168.10.20\`) ping tới **ISP** (\`203.0.113.2\`).
   - Cho phép mọi lưu lượng IP còn lại (bao gồm **PC1** ping tới \`203.0.113.2\`).`,
  topology: {
    nodes: [
      { id: 'PC1', type: 'pc', x: 90, y: 90 },
      { id: 'PC2', type: 'pc', x: 90, y: 240 },
      { id: 'SW1', type: 'switch', x: 230, y: 165 },
      { id: 'R1', type: 'router', x: 370, y: 165 },
      { id: 'ISP', type: 'router', x: 520, y: 165 },
    ],
    links: [
      { a: 'PC1', ai: 'GigabitEthernet0/0', b: 'SW1', bi: 'GigabitEthernet0/1' },
      { a: 'PC2', ai: 'GigabitEthernet0/0', b: 'SW1', bi: 'GigabitEthernet0/2' },
      { a: 'SW1', ai: 'GigabitEthernet0/0', b: 'R1', bi: 'GigabitEthernet0/0' },
      { a: 'R1', ai: 'GigabitEthernet0/1', b: 'ISP', bi: 'GigabitEthernet0/0' },
    ],
    notes: [
      { x: 90, y: 45, text: '192.168.10.10 (Permit)' },
      { x: 90, y: 290, text: '192.168.10.20 (Block ICMP)' },
      { x: 445, y: 120, text: '203.0.113.0/30' },
      { x: 520, y: 225, text: 'ISP: 203.0.113.2' },
    ],
  },
  initialConfig: {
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
ip default-gateway 192.168.10.1
!
interface GigabitEthernet0/0
 ip address 192.168.10.20 255.255.255.0
 no shutdown
!`,
    SW1: `hostname SW1
!`,
    R1: `hostname R1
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
!`,
  },
  tasks: [
    {
      id: 't1',
      text: 'Đánh dấu hướng NAT trên **R1**: `ip nat inside` trên `GigabitEthernet0/0` và `ip nat outside` trên `GigabitEthernet0/1`.',
      checks: [
        { type: 'config', device: 'R1', section: 'interface GigabitEthernet0/0', line: 'ip nat inside' },
        { type: 'config', device: 'R1', section: 'interface GigabitEthernet0/1', line: 'ip nat outside' },
      ],
      hint: 'Vào từng interface trên R1 và gõ `ip nat inside` (Gi0/0) và `ip nat outside` (Gi0/1).',
    },
    {
      id: 't2',
      text: 'Cấu hình PAT Overload trên **R1** cho mạng `192.168.10.0/24` sử dụng địa chỉ của `GigabitEthernet0/1`.',
      checks: [
        { type: 'config', device: 'R1', line: '/^ip nat inside source list \\S+ interface GigabitEthernet0\\/1 overload$/' },
      ],
      hint: 'Tạo `access-list 1 permit 192.168.10.0 0.0.0.255`, sau đó gõ `ip nat inside source list 1 interface GigabitEthernet0/1 overload`.',
    },
    {
      id: 't3',
      text: 'Tạo Extended ACL chặn **PC2** (`192.168.10.20`) gửi ICMP tới `203.0.113.2`, cho phép lưu lượng khác, và áp dụng chiều `in` lên `GigabitEthernet0/0` của **R1**.',
      checks: [
        { type: 'config', device: 'R1', section: 'interface GigabitEthernet0/0', line: '/^ip access-group \\S+ in$/' },
      ],
      hint: 'Dùng `ip access-list extended BLOCK_PC2` -> `deny icmp host 192.168.10.20 host 203.0.113.2` -> `permit ip any any`, sau đó áp vào Gi0/0 bằng `ip access-group BLOCK_PC2 in`.',
    },
    {
      id: 't4',
      text: 'Xác minh chính sách: **PC1** ping thành công tới `203.0.113.2`, trong khi **PC2** bị chặn không thể ping `203.0.113.2`.',
      checks: [
        { type: 'ping', device: 'PC1', target: '203.0.113.2', expect: true },
        { type: 'ping', device: 'PC2', target: '203.0.113.2', expect: false },
      ],
      hint: 'Kiểm tra bằng `show access-lists`, `show ip nat statistics` trên R1 và thử `ping 203.0.113.2` từ PC1 và PC2.',
    },
  ],
  solution: {
    R1: `access-list 1 permit 192.168.10.0 0.0.0.255
!
ip nat inside source list 1 interface GigabitEthernet0/1 overload
!
ip access-list extended BLOCK_PC2
 deny icmp host 192.168.10.20 host 203.0.113.2
 permit ip any any
!
interface GigabitEthernet0/0
 ip nat inside
 ip access-group BLOCK_PC2 in
!
interface GigabitEthernet0/1
 ip nat outside
!`,
  },
};
