(() => {
  const clock = document.getElementById('istClock');
  if (!clock) return;

  const formatter = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
  });

  const updateClock = () => {
    clock.textContent = 'IST ' + formatter.format(new Date());
  };

  updateClock();
  window.setInterval(updateClock, 1000);
})();
