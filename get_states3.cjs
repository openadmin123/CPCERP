const fs = require('fs');
const content = fs.readFileSync('src/components/OutboundModule.tsx', 'utf8');

const missingStates = `
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [printTargetPO, setPrintTargetPO] = useState<any>(null);
  const [finMetrics, setFinMetrics] = useState<any>({ qty: 0, inbound: 0, outbound: 0, profit: 0 });
`;

let newContent = content.replace("const [countdownAction, setCountdownAction] = useState<'save' | 'revoke' | null>(null);", "const [countdownAction, setCountdownAction] = useState<'save' | 'revoke' | null>(null);\n" + missingStates);

fs.writeFileSync('src/components/OutboundModule.tsx', newContent, 'utf8');
