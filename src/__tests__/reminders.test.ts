import { reminderTimes } from '../notifications/reminders';

jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));

describe('reminderTimes', () => {
  it('spaces reminders from start to end hour inclusive', () => {
    const times = reminderTimes({ enabled: true, startHour: 9, endHour: 21, intervalMin: 120 });
    expect(times.map((m) => `${m / 60}`)).toEqual(['9', '11', '13', '15', '17', '19', '21']);
  });

  it('handles 90-minute steps', () => {
    const times = reminderTimes({ enabled: true, startHour: 9, endHour: 12, intervalMin: 90 });
    expect(times).toEqual([540, 630, 720]);
  });
});
