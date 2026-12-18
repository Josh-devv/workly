using Microsoft.EntityFrameworkCore;
using Workly.Api.Models;

namespace Workly.Api.Data;

public class WorklyDbContext(
    DbContextOptions<WorklyDbContext> options
) : DbContext(options)
{
    public DbSet<Clients> Client => Set<Clients>();
    public DbSet<Projects> Project => Set<Projects>();
    public DbSet<Organizations> Organization => Set<Organizations>();
    public DbSet<Users> User => Set<Users>();
    public DbSet<OrgInvitations> OrgInvitation => Set<OrgInvitations>();
    public DbSet<OrgMembers> OrgMember => Set<OrgMembers>();
    public DbSet<Tasks> Task => Set<Tasks>();
    public DbSet<TimeEntries> TimeEntry => Set<TimeEntries>();
    public DbSet<VideoDeliverables> VideoDeliverable => Set<VideoDeliverables>();
    public DbSet<VideoRevisions> VideoRevision => Set<VideoRevisions>();
    public DbSet<VideoReviews> VideoReview => Set<VideoReviews>();
    public DbSet<VideoComments> VideoComment => Set<VideoComments>();
    public DbSet<ClientPortalUsers> ClientPortalUser => Set<ClientPortalUsers>();
    public DbSet<ClientProjectUpdates> ClientProjectUpdate => Set<ClientProjectUpdates>();
    public DbSet<Notifications> Notification => Set<Notifications>();
    public DbSet<ClientInvitations> ClientInvitation => Set<ClientInvitations>();
    public DbSet<MediaProviderConnections> MediaProviderConnection => Set<MediaProviderConnections>();
    public DbSet<ProviderOAuthStates> ProviderOAuthState => Set<ProviderOAuthStates>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {

       
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<Clients>(entity =>
        {
            entity.Property(c => c.Id)
                .HasDefaultValueSql("gen_random_uuid()");

            entity.Property(c => c.Created_At)
                .HasDefaultValueSql("now()");

            entity.Property(c => c.Updated_At)
                .HasDefaultValueSql("now()");
        });

        modelBuilder.Entity<Organizations>(entity =>
        {
            entity.Property(c => c.Id)
                .HasDefaultValueSql("gen_random_uuid()");

            entity.Property(c => c.Created_At)
                .HasDefaultValueSql("now()");
        });

        modelBuilder.Entity<VideoDeliverables>(entity =>
        {
            entity.Property(deliverable => deliverable.Id)
                .HasDefaultValueSql("gen_random_uuid()");
            entity.Property(deliverable => deliverable.CreatedAt)
                .HasDefaultValueSql("now()");
            entity.Property(deliverable => deliverable.UpdatedAt)
                .HasDefaultValueSql("now()");
            entity.HasIndex(deliverable => deliverable.ProjectId);
            entity.HasOne<Projects>()
                .WithMany()
                .HasForeignKey(deliverable => deliverable.ProjectId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<VideoRevisions>(entity =>
        {
            entity.Property(revision => revision.Id)
                .HasDefaultValueSql("gen_random_uuid()");
            entity.Property(revision => revision.CreatedAt)
                .HasDefaultValueSql("now()");
            entity.HasIndex(revision => new { revision.DeliverableId, revision.RevisionNumber })
                .IsUnique();
            entity.HasOne<VideoDeliverables>()
                .WithMany()
                .HasForeignKey(revision => revision.DeliverableId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<VideoReviews>(entity =>
        {
            entity.Property(review => review.Id)
                .HasDefaultValueSql("gen_random_uuid()");
            entity.Property(review => review.CreatedAt)
                .HasDefaultValueSql("now()");
            entity.HasIndex(review => new { review.RevisionId, review.CreatedAt });
            entity.HasOne<VideoRevisions>()
                .WithMany()
                .HasForeignKey(review => review.RevisionId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<VideoComments>(entity =>
        {
            entity.Property(comment => comment.Id)
                .HasDefaultValueSql("gen_random_uuid()");
            entity.Property(comment => comment.CreatedAt)
                .HasDefaultValueSql("now()");
            entity.HasIndex(comment => new { comment.DeliverableId, comment.CreatedAt });
            entity.HasOne<VideoDeliverables>()
                .WithMany()
                .HasForeignKey(comment => comment.DeliverableId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<ClientPortalUsers>(entity =>
        {
            entity.Property(clientUser => clientUser.Id)
                .HasDefaultValueSql("gen_random_uuid()");
            entity.Property(clientUser => clientUser.CreatedAt)
                .HasDefaultValueSql("now()");
            entity.HasIndex(clientUser => new { clientUser.ClientId, clientUser.UserId })
                .IsUnique();
            entity.HasOne<Clients>()
                .WithMany()
                .HasForeignKey(clientUser => clientUser.ClientId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<ClientProjectUpdates>(entity =>
        {
            entity.Property(update => update.Id)
                .HasDefaultValueSql("gen_random_uuid()");
            entity.Property(update => update.CreatedAt)
                .HasDefaultValueSql("now()");
            entity.HasIndex(update => new { update.ProjectId, update.CreatedAt });
            entity.HasOne<Projects>()
                .WithMany()
                .HasForeignKey(update => update.ProjectId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<Notifications>(entity =>
        {
            entity.Property(notification => notification.Id)
                .HasDefaultValueSql("gen_random_uuid()");
            entity.Property(notification => notification.CreatedAt)
                .HasDefaultValueSql("now()");
            entity.HasIndex(notification => new
            {
                notification.UserId,
                notification.CreatedAt
            });
        });

        modelBuilder.Entity<ClientInvitations>(entity =>
        {
            entity.Property(invitation => invitation.Id)
                .HasDefaultValueSql("gen_random_uuid()");
            entity.Property(invitation => invitation.CreatedAt)
                .HasDefaultValueSql("now()");
            entity.HasIndex(invitation => invitation.TokenHash)
                .IsUnique();
            entity.HasIndex(invitation => new { invitation.ClientId, invitation.Email });
            entity.HasOne<Clients>()
                .WithMany()
                .HasForeignKey(invitation => invitation.ClientId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<MediaProviderConnections>(entity =>
        {
            entity.Property(connection => connection.Id)
                .HasDefaultValueSql("gen_random_uuid()");
            entity.Property(connection => connection.CreatedAt)
                .HasDefaultValueSql("now()");
            entity.Property(connection => connection.UpdatedAt)
                .HasDefaultValueSql("now()");
            entity.HasIndex(connection => new
                {
                    connection.OrganizationId,
                    connection.Provider
                })
                .IsUnique();
        });

        modelBuilder.Entity<ProviderOAuthStates>(entity =>
        {
            entity.Property(state => state.Id)
                .HasDefaultValueSql("gen_random_uuid()");
            entity.Property(state => state.CreatedAt)
                .HasDefaultValueSql("now()");
            entity.HasIndex(state => state.StateHash)
                .IsUnique();
            entity.HasIndex(state => state.ExpiresAt);
        });
    }
}