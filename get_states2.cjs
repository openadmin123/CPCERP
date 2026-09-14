const fs = require('fs');
const content = fs.readFileSync('src/components/OutboundModule.tsx', 'utf8');

const missingStates = `
  const [countdownModalOpen, setCountdownModalOpen] = useState(false);
  const [countdownMessage, setCountdownMessage] = useState('');
  const [countdownValue, setCountdownValue] = useState(3);
  const [countdownAction, setCountdownAction] = useState<'save' | 'revoke' | null>(null);
`;

let newContent = content.replace("const [zoomImgUrl, setZoomImgUrl] = useState<string | null>(null);", "const [zoomImgUrl, setZoomImgUrl] = useState<string | null>(null);\n" + missingStates);

fs.writeFileSync('src/components/OutboundModule.tsx', newContent, 'utf8');
