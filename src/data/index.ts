// Puerta de entrada a la capa de datos para la interfaz.
export { initDatabase } from './bootstrap';
export { watchAppData, type LiveState } from './live';
export { addTransaction, updateTransaction, deleteTransaction, restoreTransaction, deleteSampleTransactions, deleteAllTransactions, type SaveResult } from './transactionsRepo';
export { updateProfile, addCustomSubcategory, removeCustomSubcategory } from './settingsRepo';
export { addRecurring, stopRecurring, resumeRecurring, catchUpRecurring, type RecurringResult } from './recurringRepo';
export { exportBackup, previewImport, applyImport, undoLastChange, type ImportPreview } from './backupService';
export { setMeta } from './meta';
export { addGoal, updateGoal, contributeToGoal, deleteGoal, restoreGoal, type GoalResult } from './goalsRepo';
