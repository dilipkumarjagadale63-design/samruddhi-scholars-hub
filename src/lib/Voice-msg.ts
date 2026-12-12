export const speakAttendance = (nav: string, date: string, present: boolean) => {
  let msg = "";
  if (present) {
    msg = `Mi Samruddhi Classes Barshi madhun bolat ahe, aaj ${date} divshi ${nav} tution la ala ahe, Dhanyavad`;
  } else {
    msg = `Mi Samruddhi Classes Barshi madhun bolat ahe, aaj ${date} divshi ${nav} tution la ala nahi, Dhanyavad`;
  }
  const u = new SpeechSynthesisUtterance(msg);
  u.lang = 'mr-IN';
  u.rate = 0.9;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
};

export const speakMarks = (nav: string, marks: number, total: number) => {
  let msg = `Mi Samruddhi Classes Barshi madhun bolat ahe, ${nav} la ${total} paiki ${marks} padle, Dhanyavad`;
  const u = new SpeechSynthesisUtterance(msg);
  u.lang = 'mr-IN';
  u.rate = 0.9;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
};
