import { Activity, Team, User, Workout } from '../models/index.js';
import mongoose from 'mongoose';

function badRequest(message: string) {
  return Object.assign(new Error(message), { status: 400 });
}

function notFound(message: string) {
  return Object.assign(new Error(message), { status: 404 });
}

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(input: unknown) {
  if (!input || typeof input !== 'object') {
    throw badRequest('Activity details are required');
  }

  const { userId, teamId, type, minutes } = input as {
    userId?: unknown;
    teamId?: unknown;
    type?: unknown;
    minutes?: unknown;
  };

  if (
    typeof userId !== 'string'
    || typeof teamId !== 'string'
    || typeof type !== 'string'
    || typeof minutes !== 'number'
  ) {
    throw badRequest('User, team, type, and minutes are required');
  }

  if (
    !mongoose.isObjectIdOrHexString(userId)
    || !mongoose.isObjectIdOrHexString(teamId)
  ) {
    throw badRequest('Valid userId and teamId are required');
  }

  const trimmedType = type.trim();
  if (!trimmedType || !Number.isFinite(minutes) || minutes < 1) {
    throw badRequest('Valid type and minutes are required');
  }

  const [user, team] = await Promise.all([
    User.findById(userId).lean(),
    Team.findById(teamId).lean(),
  ]);
  if (!user) throw notFound('User not found');
  if (!team) throw notFound('Team not found');

  return Activity.create({
    user: user._id,
    team: team._id,
    type: trimmedType,
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(input: unknown) {
  if (!input || typeof input !== 'object') {
    throw badRequest('Team details are required');
  }

  const { name, mascot, members } = input as {
    name?: unknown;
    mascot?: unknown;
    members?: unknown;
  };

  if (typeof name !== 'string' || typeof mascot !== 'string') {
    throw badRequest('Team name and mascot are required');
  }

  const trimmedName = name.trim();
  const trimmedMascot = mascot.trim();
  if (!trimmedName || !trimmedMascot) {
    throw badRequest('Team name and mascot are required');
  }

  if (members !== undefined && !Array.isArray(members)) {
    throw badRequest('Team members must be an array');
  }

  const memberIds = (members ?? []) as unknown[];
  if (memberIds.some((memberId) => typeof memberId !== 'string' || !mongoose.isObjectIdOrHexString(memberId))) {
    throw badRequest('Team members must contain valid user IDs');
  }

  const ids = memberIds as string[];
  if (ids.length) {
    const users = await User.find({ _id: { $in: ids } }).select('_id').lean();
    if (users.length !== new Set(ids).size) {
      throw notFound('One or more team members were not found');
    }
  }

  return Team.create({
    name: trimmedName,
    mascot: trimmedMascot,
    members: ids,
  });
}

export async function getLeaderboard() {
  const entries = await Activity.aggregate([
    {
      $group: {
        _id: '$team',
        totalPoints: { $sum: '$points' },
      },
    },
    {
      $lookup: {
        from: Team.collection.name,
        localField: '_id',
        foreignField: '_id',
        as: 'team',
      },
    },
    { $unwind: '$team' },
    { $sort: { totalPoints: -1 } },
  ]);

  return entries.map((entry: { team: { name: string }; totalPoints: number }, index: number) => ({
    teamName: entry.team.name,
    totalPoints: entry.totalPoints,
    rank: index + 1,
  }));
}

export async function suggestWorkouts(userEmail: string) {
  const email = decodeURIComponent(userEmail).trim();
  const user = await User.findOne({ email }).lean();
  if (!user) throw notFound('User not found');

  const recentActivity = await Activity.findOne({ user: user._id })
    .sort({ occurredAt: -1 })
    .lean();

  const activityType = recentActivity?.type?.toLowerCase() ?? '';
  const activityFocus = activityType.includes('run') || activityType.includes('cycle')
    ? 'endurance'
    : activityType.includes('strength')
      ? 'strength'
      : activityType.includes('walk')
        ? 'mobility'
        : '';
  const preferredFocus = activityFocus || user.fitnessGoal.toLowerCase();

  const workouts = await Workout.find().lean();
  const ranked = [...workouts].sort((left, right) => {
    const leftMatch = left.focus.toLowerCase() === preferredFocus ? 0 : 1;
    const rightMatch = right.focus.toLowerCase() === preferredFocus ? 0 : 1;
    return leftMatch - rightMatch;
  });

  const reason = recentActivity
    ? `Recommended for your recent ${recentActivity.type} activity and ${preferredFocus} focus.`
    : `Recommended to match your ${preferredFocus} fitness goal.`;

  return ranked.map((workout) => ({ ...workout, reason }));
}

export { User };
