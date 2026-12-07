package fr.sogodogo.ged.stats;

record DashboardResponse(Overview overview) {

    record Overview(long totalDocuments, long totalUsers, long recentDocuments) {}
}
