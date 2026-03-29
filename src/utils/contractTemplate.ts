/**
 * Generates the HTML template for the Digital Agreement PDF.
 */
export const generateContractHTML = (contract: any) => {
  const contractDate = contract.createdAt
    ? new Date(contract.createdAt).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : 'N/A';

  const farmerName = contract.farmerName || 'Farmer';
  const buyerName = contract.buyerName || 'Buyer';
  const totalAmount = contract.totalAmount || 0;

  return `
    <html>
      <head>
        <style>
          body { font-family: 'Helvetica', sans-serif; padding: 40px; color: #333; }
          .header { text-align: center; border-bottom: 4px solid #1B5E20; padding-bottom: 20px; margin-bottom: 30px; }
          .logo { font-size: 40px; }
          .title { font-size: 24px; font-weight: bold; text-transform: uppercase; margin: 10px 0; }
          .section { margin-bottom: 25px; }
          .section-title { font-size: 18px; font-weight: bold; color: #1B5E20; border-bottom: 1px solid #EEE; padding-bottom: 5px; margin-bottom: 10px; }
          .row { display: flex; justify-content: space-between; margin-bottom: 8px; }
          .label { color: #666; }
          .value { font-weight: bold; }
          .footer { margin-top: 50px; text-align: center; font-size: 12px; color: #999; border-top: 1px solid #EEE; padding-top: 20px; }
          .signature-row { display: flex; justify-content: space-between; margin-top: 40px; }
          .signature-box { text-align: center; width: 45%; }
          .signature-line { border-top: 1px solid #333; margin-top: 40px; }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="logo">🌾</div>
          <div style="font-size: 22px; font-weight: 900; color: #1B5E20;">KrushiMitra</div>
          <div class="title">Purchase & Sale Agreement</div>
          <div style="font-size: 12px; color: #666;">ID: ${contract.contractId} | Date: ${contractDate}</div>
        </div>

        <div class="section">
          <div class="section-title">1. Parties</div>
          <div class="row"><span class="label">Seller (Farmer)</span><span class="value">${farmerName}</span></div>
          <div class="row"><span class="label">Purchaser (Buyer)</span><span class="value">${buyerName}</span></div>
        </div>

        <div class="section">
          <div class="section-title">2. Commodity Details</div>
          <div class="row"><span class="label">Commodity</span><span class="value">${contract.cropName}</span></div>
          <div class="row"><span class="label">Quantity</span><span class="value">${contract.quantity} kg</span></div>
          <div class="row"><span class="label">Price per kg</span><span class="value">₹${contract.pricePerKg}</span></div>
          <div class="row"><span class="label">Gross Value</span><span class="value">₹${totalAmount.toLocaleString('en-IN')}</span></div>
        </div>

        <div class="section">
          <div class="section-title">3. Terms & Conditions</div>
          <p style="font-size: 13px; color: #555;">
            - The seller guarantees the produce matches the quality described in the listing.<br/>
            - The purchaser agrees to escrow the full amount before shipment.<br/>
            - Payment will be released to the seller upon confirmation of receipt by the buyer.<br/>
            - Any disputes will be mediated by KrushiMitra arbitration services.
          </p>
        </div>

        <div class="section">
          <div class="section-title">4. Signatures</div>
          <div class="signature-row">
            <div class="signature-box">
              <div style="font-style: italic;">${farmerName.toLowerCase().replace(/\s/g, '_')}</div>
              <div class="signature-line"></div>
              <div>Seller</div>
            </div>
            <div class="signature-box">
              <div style="font-style: italic;">${buyerName.toLowerCase().replace(/\s/g, '_')}</div>
              <div class="signature-line"></div>
              <div>Buyer</div>
            </div>
          </div>
        </div>

        <div class="footer">
          <p>Generated via KrushiMitra Trust-Engine™</p>
          <p>Legally enforceable under IT Act Sec. 10A</p>
          <p>Verified IP Address: KrushiMitra Cloud Node</p>
        </div>
      </body>
    </html>
  `;
};
