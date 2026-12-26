// Puerta de entrada a la capa de datos para la interfaz.
export { initDatabase } from './bootstrap';
export { watchAppData, type LiveState } from './live';
export { addTransaction, updateTransaction, deleteTransaction, restoreTransaction, deleteSampleTransactions, deleteAllTransactions, type SaveResult } from './transactionsRepo';
export { updateProfile, setSavingsBalance, saveCategories, applyCategoryChange, addSubcategoryTo } from './settingsRepo';
export { addRecurring, stopRecurring, stopRecurringFrom, resumeRecurring, confirmRecurring, undoConfirmRecurring, skipRecurring, unskipRecurring, editRecurring, deleteRecurring, restoreRecurring, unconfirmRecurring, deleteConfirmedRecurring, type RecurringResult, type ConfirmResult } from './recurringRepo';
export { exportBackup, previewImport, applyImport, undoLastChange, type ImportPreview } from './backupService';
export { setMeta } from './meta';
export { addGoal, updateGoal, contributeToGoal, deleteGoal, restoreGoal, finishGoal, reopenGoal, type GoalResult, type ContributionResult, type RemovedGoal } from './goalsRepo';
export { wipeDatabase } from './db';
