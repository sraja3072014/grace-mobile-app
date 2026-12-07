// src/pages/4_Connect/PollingPage.jsx
import { useState } from 'react';
import { BarChart3, CheckCircle2 } from 'lucide-react';
import GlassCard from '../../components/common/GlassCard';

const INITIAL_POLLS = [
  {
    id: 'poll-service-timing',
    question: 'Preferred Easter Sunrise Service Timing?',
    closes: 'Closes Saturday 6 PM',
    options: [
      { id: 'opt-1', label: '05:30 AM Sunrise Sanctuary', votes: 86 },
      { id: 'opt-2', label: '06:30 AM Combined Service', votes: 54 },
      { id: 'opt-3', label: '08:00 AM Regular Morning', votes: 32 }
    ]
  },
  {
    id: 'poll-outreach',
    question: 'Next Month Community Outreach Focus',
    closes: 'Closes Sunday 9 PM',
    options: [
      { id: 'opt-a', label: 'Medical & Eye Camp (Koduvai)', votes: 64 },
      { id: 'opt-b', label: 'Youth Career & Gospel Night', votes: 49 },
      { id: 'opt-c', label: 'Widows & Seniors Care Kits', votes: 71 }
    ]
  }
];

export default function PollingPage({ theme = {} }) {
  const [polls, setPolls] = useState(INITIAL_POLLS);
  const [votedIds, setVotedIds] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('graceos_poll_votes') || '{}');
    } catch {
      return {};
    }
  });

  const handleVote = (pollId, optionId) => {
    if (votedIds[pollId]) return;
    const nextPolls = polls.map(poll => {
      if (poll.id !== pollId) return poll;
      return {
        ...poll,
        options: poll.options.map(opt =>
          opt.id === optionId ? { ...opt, votes: opt.votes + 1 } : opt
        )
      };
    });
    const nextVotes = { ...votedIds, [pollId]: optionId };
    setPolls(nextPolls);
    setVotedIds(nextVotes);
    localStorage.setItem('graceos_poll_votes', JSON.stringify(nextVotes));
  };

  return (
    <div className="space-y-3 animate-in fade-in duration-300">
      <div className="px-1">
        <h2 className="text-base font-extrabold tracking-tight flex items-center gap-1.5 text-white">
          <BarChart3 size={18} style={{ color: theme?.accent || '#06b6d4' }} />
          <span>Congregation Polling</span>
        </h2>
        <span className="text-[11px] text-slate-400 font-semibold">
          Live Church Consensus &amp; Ministry Feedback
        </span>
      </div>

      {polls.map(poll => {
        const totalVotes = poll.options.reduce((sum, opt) => sum + opt.votes, 0) || 1;
        const userChoice = votedIds[poll.id];

        return (
          <GlassCard key={poll.id} className="p-4 space-y-3" theme={theme}>
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-xs font-black text-white leading-snug">{poll.question}</h3>
              <span className="shrink-0 text-[9px] font-mono px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                {poll.closes}
              </span>
            </div>

            <div className="space-y-2">
              {poll.options.map(opt => {
                const pct = Math.round((opt.votes / totalVotes) * 100);
                const isSelected = userChoice === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={Boolean(userChoice)}
                    onClick={() => handleVote(poll.id, opt.id)}
                    className={`w-full relative overflow-hidden rounded-2xl border p-2.5 text-left transition ${
                      isSelected
                        ? 'border-emerald-400/60 bg-emerald-500/15'
                        : 'border-white/10 bg-white/[0.04] hover:bg-white/[0.08]'
                    } ${userChoice ? 'cursor-default' : 'cursor-pointer active:scale-[0.99]'}`}
                  >
                    <div
                      className="absolute inset-y-0 left-0 bg-cyan-500/15 transition-all duration-500"
                      style={{ width: userChoice ? `${pct}%` : '0%' }}
                    />
                    <div className="relative z-10 flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-white flex items-center gap-1.5">
                        {isSelected && <CheckCircle2 size={13} className="text-emerald-400 shrink-0" />}
                        {opt.label}
                      </span>
                      {userChoice && (
                        <span className="font-mono text-[11px] font-bold text-cyan-300 shrink-0">
                          {pct}% ({opt.votes})
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="text-[10px] text-slate-400 font-mono text-right">
              {totalVotes} total responses {userChoice ? '• Vote recorded' : '• Tap an option to vote'}
            </div>
          </GlassCard>
        );
      })}
    </div>
  );
}
