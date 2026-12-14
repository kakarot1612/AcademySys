export default {
  id: 'lab-secplus-hardening',
  exam: 'SECPLUS',
  topicId: 'secplus-concepts',
  title: 'Device Hardening, SSHv2 & Local AAA',
  difficulty: 'basic',
  minutes: 25,
  kind: 'config',
  description: `## Bối cảnh
Router biên **R1** (\`10.10.10.1/24\`) mới được triển khai và kết nối trực tiếp tới máy quản trị **Admin-PC** (\`10.10.10.10/24\`). Hiện tại thiết bị vẫn để nhiều thiết lập mặc định kém an toàn (còn bật \`ip domain-lookup\`, chưa có mật khẩu privileged mã hóa, chưa bật AAA và SSHv2 cho kết nối quản trị từ xa).

## Yêu cầu (System Hardening)
1. Tắt tra cứu DNS trên CLI (\`no ip domain-lookup\`), cấu hình mật khẩu privileged bằng \`enable secret\` và bật \`service password-encryption\`.
2. Cấu hình tên miền \`ip domain-name secplus.lab\` và bắt buộc sử dụng **SSHv2** (\`ip ssh version 2\`).
3. Bật mô hình **AAA** (\`aaa new-model\`) và tạo tài khoản quản trị cục bộ \`username secadmin privilege 15 secret Cisco123\`.
4. Bảo mật các đường kết nối từ xa \`line vty 0 4\`: chỉ cho phép SSH (\`transport input ssh\`) và xác thực bằng cơ sở dữ liệu cục bộ (\`login local\`).
5. Xác minh khả năng kết nối quản trị từ **Admin-PC** tới **R1** (\`10.10.10.1\`).`,
  topology: {
    nodes: [
      { id: 'Admin-PC', type: 'pc', x: 140, y: 150 },
      { id: 'R1', type: 'router', x: 420, y: 150 },
    ],
    links: [
      { a: 'Admin-PC', ai: 'GigabitEthernet0/0', b: 'R1', bi: 'GigabitEthernet0/0' },
    ],
    notes: [
      { x: 140, y: 100, text: '10.10.10.10/24' },
      { x: 420, y: 100, text: '10.10.10.1/24 (Mgmt)' },
      { x: 280, y: 195, text: 'SSHv2 + Local AAA' },
    ],
  },
  initialConfig: {
    'Admin-PC': `hostname Admin-PC
!
no ip routing
ip default-gateway 10.10.10.1
!
interface GigabitEthernet0/0
 ip address 10.10.10.10 255.255.255.0
 no shutdown
!`,
    R1: `hostname R1
!
ip domain-lookup
!
interface GigabitEthernet0/0
 ip address 10.10.10.1 255.255.255.0
 no shutdown
!`,
  },
  tasks: [
    {
      id: 't1',
      text: 'Hardening cơ bản trên **R1**: tắt `ip domain-lookup`, cấu hình `enable secret` và bật `service password-encryption`.',
      checks: [
        { type: 'config', device: 'R1', line: 'ip domain-lookup', absent: true },
        { type: 'config', device: 'R1', line: '/^enable secret \\S+/' },
        { type: 'config', device: 'R1', line: 'service password-encryption' },
      ],
      hint: 'Trong chế độ global config của R1 gõ: `no ip domain-lookup`, `enable secret Cisco@2024`, `service password-encryption`.',
    },
    {
      id: 't2',
      text: 'Cấu hình tên miền `secplus.lab` và ép sử dụng giao thức **SSHv2** trên **R1**.',
      checks: [
        { type: 'config', device: 'R1', line: 'ip domain-name secplus.lab' },
        { type: 'config', device: 'R1', line: 'ip ssh version 2' },
      ],
      hint: 'Gõ `ip domain-name secplus.lab`, `crypto key generate rsa modulus 2048` và `ip ssh version 2`.',
    },
    {
      id: 't3',
      text: 'Bật `aaa new-model` và tạo tài khoản quản trị `secadmin` với quyền `privilege 15` và mật khẩu `secret Cisco123` trên **R1**.',
      checks: [
        { type: 'config', device: 'R1', line: 'aaa new-model' },
        { type: 'config', device: 'R1', line: '/^username secadmin privilege 15 secret \\S+/' },
      ],
      hint: 'Gõ `aaa new-model` và `username secadmin privilege 15 secret Cisco123`.',
    },
    {
      id: 't4',
      text: 'Bảo mật `line vty 0 4` trên **R1** bằng `transport input ssh` và `login local`, đồng thời xác minh **Admin-PC** ping tới **R1** (`10.10.10.1`).',
      checks: [
        { type: 'config', device: 'R1', section: 'line vty 0 4', line: 'transport input ssh' },
        { type: 'config', device: 'R1', section: 'line vty 0 4', line: 'login local' },
        { type: 'ping', device: 'Admin-PC', target: '10.10.10.1', expect: true },
      ],
      hint: 'Vào `line vty 0 4`, gõ `transport input ssh` và `login local`. Kiểm tra bằng `show running-config` trên R1 và `ping 10.10.10.1` từ Admin-PC.',
    },
  ],
  solution: {
    R1: `no ip domain-lookup
enable secret Cisco@2024
service password-encryption
ip domain-name secplus.lab
ip ssh version 2
username secadmin privilege 15 secret Cisco123
aaa new-model
!
line vty 0 4
 transport input ssh
 login local
!`,
  },
};
