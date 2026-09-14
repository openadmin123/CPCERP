const fs = require('fs');
const content = fs.readFileSync('src/components/OutboundModule.tsx', 'utf8');

const missingStates = `
  const [shipModalOpen, setShipModalOpen] = useState(false);
  const [shipTargetPO, setShipTargetPO] = useState<any>(null);
  const [shipDetails, setShipDetails] = useState<any[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmPrintModal, setConfirmPrintModal] = useState<{isOpen: boolean, poToPrint: any | null}>({isOpen: false, poToPrint: null});
  const [finModalOpen, setFinModalOpen] = useState(false);
  const [finTargetPO, setFinTargetPO] = useState<any>(null);
  const [finData, setFinData] = useState<any>({
    invoiceNo: '',
    isInvoiced: false,
    isPaid: false,
    existingShippingUrls: [],
    shippingFiles: [],
    existingPaymentUrls: [],
    paymentFiles: [],
    existingReceiptUrls: [],
    receiptFiles: []
  });
  const [isFinSaving, setIsFinSaving] = useState(false);
  const [bulkProfitInput, setBulkProfitInput] = useState('');
  const [zoomImgUrl, setZoomImgUrl] = useState<string | null>(null);
`;

let newContent = content.replace("const [message, setMessage] = useState({ text: '', type: '' });", "const [message, setMessage] = useState({ text: '', type: '' });\n" + missingStates);

fs.writeFileSync('src/components/OutboundModule.tsx', newContent, 'utf8');
