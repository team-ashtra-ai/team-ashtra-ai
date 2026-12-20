(async function () {
  const input = document.getElementById('teaching-hours');
  const rateNodes = document.querySelectorAll('[data-hourly-rate]');
  const totalNode = document.querySelector('[data-tuition-total]');
  const calculationNode = document.querySelector('[data-calculation]');
  let currency = 'USD';
  const money = value => new Intl.NumberFormat('en-US', {
    style: 'currency', currency, maximumFractionDigits: 2
  }).format(value);

  try {
    const response = await fetch('/assets/data/pricing.json', { cache: 'no-cache' });
    if (!response.ok) throw new Error('Rate unavailable');
    const facts = await response.json();
    const rate = Number(facts.amount);
    const minutes = Number(facts.duration_minutes);
    if (!Number.isFinite(rate) || rate <= 0 || minutes !== 60 || facts.currency !== 'USD') throw new Error('Invalid rate');
    currency = facts.currency;
    rateNodes.forEach(node => { node.textContent = money(rate); });

    const update = () => {
      if (!input) return;
      const hours = Math.max(1, Math.min(1000, Math.floor(Number(input.value) || 1)));
      input.value = String(hours);
      if (totalNode) totalNode.textContent = money(hours * rate);
      if (calculationNode) calculationNode.textContent = `${hours} ${hours === 1 ? 'hour' : 'hours'} × ${money(rate)} per 60-minute hour.`;
      document.querySelectorAll('[data-example]').forEach(cell => {
        cell.textContent = money(Number(cell.dataset.example) * rate);
      });
    };
    input?.addEventListener('input', update);
    update();
  } catch (error) {
    rateNodes.forEach(node => { node.textContent = 'Rate temporarily unavailable'; });
    if (totalNode) totalNode.textContent = 'Unavailable';
    if (calculationNode) calculationNode.textContent = 'Please contact the school for current pricing.';
  }
})();
